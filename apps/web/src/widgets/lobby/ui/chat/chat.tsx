import { ChatMessage } from '../chat-message/chat-message';
import { Title } from '@shared/ui';
import { roomPlayerAvatarUrl, type MessageList } from '@shared/api';
import { Button, Form, Text, Textarea } from '@shared/ui';
import { useChat } from '../../model/use-chat';
import { useId } from 'react';
import { Send } from 'lucide-react';

export const Chat = ({
  title,
  showTitle = true,
  gameLayout,
  list,
  disabled,
  path,
  action,
  change,
}: {
  title: string;
  showTitle?: boolean;
  gameLayout?: {
    roomId: string;
    avatarVersions?: Record<string, string>;
    hideEmpty?: boolean;
  };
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
    log,
    handleSendMessage,
    text,
    handleTextChange,
  } = useChat({ list, path, action, change });
  const messageId = useId();

  return (
    <div className="flex min-w-0 grow flex-col gap-4">
      {showTitle && (
        <Title as="h3" variant="subsection">
          {title}
        </Title>
      )}
      {cursorValue && (
        <Button disabled={disabled} onClick={handleLoadHistory}>
          Загрузить более ранние сообщения
        </Button>
      )}
      {list === null ? (
        <Text role="status">Загружаем сообщения…</Text>
      ) : (
        <div
          className={
            gameLayout
              ? 'max-h-96 min-h-48 grow overflow-y-auto overscroll-contain px-1'
              : 'max-h-96 min-h-48 grow overflow-y-auto overscroll-contain rounded-lg bg-background p-4'
          }
          ref={log}
          role="log"
          aria-label={title}
          aria-live="polite"
          aria-relevant="additions"
        >
          {displayed.length === 0 && !gameLayout?.hideEmpty && <Text>Сообщений пока нет.</Text>}
          {displayed.map((m) => (
            <ChatMessage
              key={m.id}
              entry={m}
              compact={!!gameLayout}
              avatarUrl={
                gameLayout
                  ? roomPlayerAvatarUrl(
                      gameLayout.roomId,
                      m.sender.id,
                      gameLayout.avatarVersions?.[m.sender.id],
                    )
                  : undefined
              }
            />
          ))}
        </div>
      )}
      <Form methods={methods} onSubmit={handleSendMessage} className="mt-auto grid gap-3">
        <label htmlFor={messageId} className={gameLayout ? 'sr-only' : 'text-sm'}>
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
            placeholder={gameLayout ? 'Написать сообщение…' : undefined}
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
