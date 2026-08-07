'use client';

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bold, Italic, List, ListOrdered, Code, Link2, Save, PictureInPicture2 } from 'lucide-react';
import { cn, debounce } from '@/lib/utils';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  onSave?: () => void;
  placeholder?: string;
  className?: string;
  autoSave?: boolean;
  autoSaveDelay?: number;
  onPopOut?: () => void;
}

export function MarkdownEditor({
  value,
  onChange,
  onSave,
  placeholder = 'Write your notes here...',
  className,
  autoSave = true,
  autoSaveDelay = 2000,
  onPopOut,
}: MarkdownEditorProps) {
  const [activeTab, setActiveTab] = useState<string>('write');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Keep a ref to the latest onSave so the debounced function
  // always calls the current version without being recreated
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  // Stable debounced save — only recreated if autoSaveDelay changes
  const debouncedSave = useMemo(
    () =>
      debounce(() => {
        onSaveRef.current?.();
      }, autoSaveDelay),
    [autoSaveDelay]
  );

  // Cancel pending debounce on unmount
  useEffect(() => {
    return () => debouncedSave.cancel();
  }, [debouncedSave]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      onChange(newValue);
      if (autoSave) {
        debouncedSave();
      }
    },
    [onChange, autoSave, debouncedSave]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        debouncedSave.cancel();
        onSave?.();
      }
    },
    [onSave, debouncedSave]
  );

  // Insert markdown formatting
  const insertFormatting = useCallback(
    (prefix: string, suffix: string = prefix) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selectedText = value.substring(start, end);

      const newText =
        value.substring(0, start) +
        prefix +
        selectedText +
        suffix +
        value.substring(end);

      onChange(newText);

      // Restore cursor position
      setTimeout(() => {
        textarea.focus();
        if (selectedText) {
          textarea.setSelectionRange(start + prefix.length, end + prefix.length);
        } else {
          textarea.setSelectionRange(start + prefix.length, start + prefix.length);
        }
      }, 0);
    },
    [value, onChange]
  );

  const formatButtons = [
    { icon: Bold, action: () => insertFormatting('**'), title: 'Bold' },
    { icon: Italic, action: () => insertFormatting('*'), title: 'Italic' },
    { icon: Code, action: () => insertFormatting('`'), title: 'Code' },
    { icon: List, action: () => insertFormatting('\n- ', ''), title: 'Bullet List' },
    { icon: ListOrdered, action: () => insertFormatting('\n1. ', ''), title: 'Numbered List' },
    { icon: Link2, action: () => insertFormatting('[', '](url)'), title: 'Link' },
  ];

  return (
    <div className={cn('border rounded-md', className)}>
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex items-center justify-between border-b px-2">
          <div className="flex items-center gap-1">
            <TabsList className="h-10 bg-transparent">
              <TabsTrigger value="write" className="data-[state=active]:bg-muted">
                Write
              </TabsTrigger>
              <TabsTrigger value="preview" className="data-[state=active]:bg-muted">
                Preview
              </TabsTrigger>
            </TabsList>

            {onPopOut && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={onPopOut}
                title="Pop out notes into a separate window"
              >
                <PictureInPicture2 className="h-4 w-4" />
              </Button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {activeTab === 'write' && (
              <>
                {formatButtons.map(({ icon: Icon, action, title }) => (
                  <Button
                    key={title}
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={action}
                    title={title}
                  >
                    <Icon className="h-4 w-4" />
                  </Button>
                ))}
                <div className="w-px h-6 bg-border mx-1" />
              </>
            )}
            {onSave && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onSave}
                className="h-8"
                title="Save (Ctrl+Enter)"
              >
                <Save className="h-4 w-4 mr-1" />
                Save
              </Button>
            )}
          </div>
        </div>

        <TabsContent value="write" className="m-0">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className="min-h-[200px] border-0 rounded-none focus-visible:ring-0 resize-y"
          />
        </TabsContent>

        <TabsContent value="preview" className="m-0">
          <ScrollArea className="min-h-[200px] max-h-[500px] p-4">
            {value ? (
              <div className="markdown-content prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{value}</ReactMarkdown>
              </div>
            ) : (
              <p className="text-muted-foreground">{placeholder}</p>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}
