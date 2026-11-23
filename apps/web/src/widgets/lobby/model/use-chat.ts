import { useForm, useWatch } from 'react-hook-form';
import { useServerState } from '@shared/model';
import { useClientState } from '@shared/model';
import type { Message, MessageList } from '@shared/api';
import { api } from '@shared/api';
import type { ChangeEvent, SubmitEvent } from 'react';
import { useEffect, useRef } from 'react';

export const useChat = ({
  list,
  path,
  action,
  change,
}: {
  list: MessageList | null;
  path: string;
  action: (task: () => Promise<void>) => Promise<void>;
  change: <T>(path: string, method?: string, body?: object) => Promise<T>;
}) => {
  const methods = useForm({ shouldUseNativeValidation: true, defaultValues: { text: '' } });
  const text = useWatch({ control: methods.control, name: 'text' });

  const setText = (value: string) => methods.setValue('text', value);

  const [history, setHistory] = useServerState<Message[]>(['chat', path, 'history'], []);
  const [cursor, setCursor] = useClientState<string | undefined>();
  const [loadedHistory, setLoadedHistory] = useClientState(false);
  const log = useRef<HTMLDivElement>(null);

  const cursorValue = loadedHistory ? cursor : list?.nextCursor;
  const displayed = [...history, ...(list?.messages ?? [])].filter(
    (message, i, all) => all.findIndex((other) => other.id === message.id) === i,
  );
  const lastMessageId = list?.messages.at(-1)?.id;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lastMessageId]);

  const handleLoadHistory = () => {
    if (!cursorValue) return;
    return void action(async () => {
      const older = await api<MessageList>(`${path}?cursor=${encodeURIComponent(cursorValue)}`);
      setHistory((items) => [...older.messages, ...items]);
      setCursor(older.nextCursor);
      setLoadedHistory(true);
    });
  };

  const handleSendMessage = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim()) return;
    void action(async () => {
      await change(path, 'POST', { text });
      setText('');
    });
  };

  const handleTextChange = (e: ChangeEvent<HTMLTextAreaElement, HTMLTextAreaElement>) => {
    return setText(e.target.value);
  };

  return {
    methods,
    cursorValue,
    handleLoadHistory,
    displayed,
    log,
    handleSendMessage,
    text,
    handleTextChange,
  };
};
