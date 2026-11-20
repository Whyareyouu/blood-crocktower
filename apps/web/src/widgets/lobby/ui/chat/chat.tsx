import { Title } from '@shared/ui';
import type { MessageList } from '@shared/api';
import { Button, Form, Text, Textarea } from '@shared/ui';
import { useChat } from '../../model/use-chat';
import { useId } from 'react';
import { Send } from 'lucide-react';

export const Chat = ({
  title,
  list,
  disabled,
  path,
  action,
  change,
}: {
  title: string;
  list: MessageList | null;
  disabled: boolean;
  path: string;
  action: (task: () => Promise<void>) => Promise<void>;
  change: <T>(path: string, method?: string, body?: object) => Promise<T>;
}) => {
  const {
    methods,
    cursorValue,
    handleLoadHistory,
    displayed,
    end,
    handleSendMessage,
    text,
    handleTextChange,
  } = useChat({ list, path, action, change });
  const messageId = useId();

  return (
    <div className="flex min-w-0 grow flex-col gap-4">
      <Title as="h3" variant="subsection">
        {title}
      </Title>
      {cursorValue && (
        <Button disabled={disabled} onClick={handleLoadHistory}>
          Загрузить более ранние сообщения
        </Button>
      )}
      {list === null ? (
        <Text role="status">Загружаем сообщения…</Text>
      ) : (
        <div
          className="max-h-96 min-h-48 grow overflow-y-auto overscroll-contain rounded-lg bg-background p-4"
          role="log"
          aria-label={title}
          aria-live="polite"
          aria-relevant="additions"
        >
          {displayed.length === 0 && <Text>Сообщений пока нет.</Text>}
          {displayed.map((m) => (
            <article key={m.id}>
              <Text className="mb-1 text-sm text-muted-foreground">
                <strong>{m.sender.login}</strong> ·{' '}
                <time dateTime={m.sentAt}>
                  {new Date(m.sentAt).toLocaleTimeString('ru', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </Text>
              <Text className="mt-0 whitespace-pre-wrap">{m.text}</Text>
            </article>
          ))}
          <div ref={end} />
        </div>
      )}
      <Form methods={methods} onSubmit={handleSendMessage} className="mt-auto grid gap-3">
        <label htmlFor={messageId} className="text-sm">
          Сообщение
        </label>
        <div className="flex items-end gap-3">
          <Textarea
            id={messageId}
            className="min-h-11"
            name="text"
            value={text}
            onChange={handleTextChange}
            required
            maxLength={2000}
            rows={1}
            disabled={disabled}
          />
          <Button
            type="submit"
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label="Отправить сообщение"
            disabled={disabled || !text.trim()}
          >
            <Send aria-hidden="true" />
          </Button>
        </div>
      </Form>
    </div>
  );
};
