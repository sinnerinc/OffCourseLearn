'use client';

import React, { use, useEffect, useState, useCallback } from 'react';
import { Loader2 } from 'lucide-react';
import { MarkdownEditor } from '@/components/markdown-editor';
import { useToast } from '@/components/ui/use-toast';
import {
  useCourse,
  useLesson,
  useLessonNote,
  useUpdateNote,
} from '@/lib/hooks';

interface NotesPopoutPageProps {
  params: Promise<{ courseSlug: string; lessonSlug: string }>;
}

export default function NotesPopoutPage({ params }: NotesPopoutPageProps) {
  const { courseSlug, lessonSlug } = use(params);
  const { toast } = useToast();

  const [noteContent, setNoteContent] = useState('');

  const { data: course } = useCourse(courseSlug);
  const { data: lesson, isLoading: lessonLoading } = useLesson(lessonSlug, course?.id || '');
  const lessonId = lesson?.id || '';

  const { data: note } = useLessonNote(lessonId);
  const updateNote = useUpdateNote();

  useEffect(() => {
    if (note) {
      setNoteContent(note.content);
    }
  }, [note]);

  const handleNoteSave = useCallback(() => {
    if (!lessonId) return;
    updateNote.mutate(
      { lessonId, content: noteContent },
      {
        onSuccess: () => {
          toast({
            title: 'Note saved',
            description: 'Your note has been saved.',
          });
        },
      }
    );
  }, [lessonId, noteContent, updateNote, toast]);

  if (lessonLoading || !lesson) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen p-4 gap-3">
      <div className="shrink-0">
        <p className="text-sm text-muted-foreground truncate">{course?.title}</p>
        <h1 className="font-semibold truncate">{lesson.title}</h1>
      </div>

      <MarkdownEditor
        value={noteContent}
        onChange={setNoteContent}
        onSave={handleNoteSave}
        placeholder="Take notes for this lesson..."
      />
    </div>
  );
}
