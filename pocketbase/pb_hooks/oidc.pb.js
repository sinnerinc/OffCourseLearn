/// <reference path="../pb_data/types.d.ts" />

// OpenID Connect sign-in, configured entirely from environment variables.
//
//   OIDC_ISSUER_URL        Issuer base URL (discovery: <issuer>/.well-known/openid-configuration)
//   OIDC_CLIENT_ID         Client ID registered at the provider
//   OIDC_CLIENT_SECRET     Client secret (stays inside PocketBase)
//   OIDC_DISPLAY_NAME      Login button label (default: "SSO")
//   OIDC_DISABLE_PASSWORD  "true" → only OIDC sign-in is allowed
//   OIDC_ALLOW_SIGNUP      "true" → unknown OIDC users get a new (non-admin) account;
//                          otherwise only existing users (matched by email) can sign in
//
// The env vars are the source of truth for the "oidc" provider of the `users`
// collection: it is (re)written on every startup and removed when the vars are
// unset. Other OAuth2 providers configured in the admin UI are left alone.
//
// Note: PocketBase runs every handler in its own isolated context, so each
// handler must be self-contained (no shared top-level helpers/constants).

onBootstrap((e) => {
  e.next();

  const env = (name) => String($os.getenv(name) || '').trim();
  const flag = (name) => ['1', 'true', 'yes', 'on'].includes(env(name).toLowerCase());

  const issuer = env('OIDC_ISSUER_URL').replace(/\/+$/, '');
  const clientId = env('OIDC_CLIENT_ID');
  const clientSecret = env('OIDC_CLIENT_SECRET');
  const displayName = env('OIDC_DISPLAY_NAME') || 'SSO';
  const configured = !!(issuer && clientId && clientSecret);

  if (!configured && (issuer || clientId || clientSecret)) {
    console.warn('[OIDC] OIDC_ISSUER_URL, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET must all be set — OIDC disabled.');
  }

  const users = $app.findCollectionByNameOrId('users');
  const existing = (users.oauth2.providers || []).find((p) => p.name === 'oidc');
  const others = (users.oauth2.providers || []).filter((p) => p.name !== 'oidc');

  let provider = null;
  if (configured) {
    try {
      const res = $http.send({
        url: issuer + '/.well-known/openid-configuration',
        method: 'GET',
        timeout: 10,
      });
      if (res.statusCode !== 200) {
        throw new Error('HTTP ' + res.statusCode);
      }
      const d = res.json || {};
      if (!d.authorization_endpoint || !d.token_endpoint || !d.userinfo_endpoint) {
        throw new Error('discovery document is missing authorization/token/userinfo endpoints');
      }
      provider = {
        name: 'oidc',
        displayName: displayName,
        clientId: clientId,
        clientSecret: clientSecret,
        authURL: d.authorization_endpoint,
        tokenURL: d.token_endpoint,
        userInfoURL: d.userinfo_endpoint,
        pkce: true,
        extra: {},
      };
      console.log('[OIDC] Provider "' + displayName + '" configured from ' + issuer);
    } catch (err) {
      // The provider may simply be down while we start; keep the last working
      // endpoints (with the current credentials) rather than locking users out.
      if (existing) {
        provider = {
          name: 'oidc',
          displayName: displayName,
          clientId: clientId,
          clientSecret: clientSecret,
          authURL: existing.authURL,
          tokenURL: existing.tokenURL,
          userInfoURL: existing.userInfoURL,
          pkce: true,
          extra: {},
        };
        console.warn('[OIDC] Discovery failed (' + err + '); reusing previously discovered endpoints.');
      } else {
        console.error('[OIDC] Discovery failed (' + err + ') for ' + issuer + ' — OIDC disabled.');
      }
    }
  }

  users.oauth2.providers = provider ? others.concat([provider]) : others;
  users.oauth2.enabled = users.oauth2.providers.length > 0;
  // Never leave password sign-in disabled without a working alternative.
  users.passwordAuth.enabled = !(provider && flag('OIDC_DISABLE_PASSWORD'));
  $app.save(users);
});

// Only existing users may sign in with OIDC unless OIDC_ALLOW_SIGNUP is set.
// Existing users are linked automatically by matching email. New accounts are
// created here (as regular users) because the `users` createRule is admin-only.
onRecordAuthWithOAuth2Request((e) => {
  if (e.providerName !== 'oidc' || e.record) {
    return e.next();
  }

  const allowSignup = ['1', 'true', 'yes', 'on'].includes(
    String($os.getenv('OIDC_ALLOW_SIGNUP') || '').trim().toLowerCase()
  );
  const email = String((e.oAuth2User && e.oAuth2User.email) || '').trim();

  if (!allowSignup) {
    throw new ForbiddenError(
      'No OffCourseLearn account exists for ' + (email || 'this identity') + '. Ask an administrator to create one.'
    );
  }
  if (!email) {
    throw new BadRequestError('The identity provider did not return an email address.');
  }

  const record = new Record(e.collection);
  record.set('email', email);
  record.set('name', String(e.oAuth2User.name || '').slice(0, 255));
  record.set('role', 'user');
  record.set('verified', true);
  record.setRandomPassword();
  e.app.save(record);

  e.record = record;
  e.isNewRecord = true;
  return e.next();
}, 'users');
