import styles from './style.module.css';
import { Title } from '@shared/ui';
import type { MessageList } from '@shared/api';
import { Button, Form, Text, Textarea } from '@shared/ui';
import { useChat } from '../../model/use-chat';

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

  return (
    <div className={styles['chat']}>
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
          className={styles['messages']}
          role="log"
          aria-label={title}
          aria-live="polite"
          aria-relevant="additions"
        >
          {displayed.length === 0 && <Text>Сообщений пока нет.</Text>}
          {displayed.map((m) => (
            <article key={m.id}>
              <Text className={styles['message-meta']}>
                <strong>{m.sender.login}</strong> ·{' '}
                <time dateTime={m.sentAt}>
                  {new Date(m.sentAt).toLocaleTimeString('ru', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </time>
              </Text>
              <Text className={styles['message-text']}>{m.text}</Text>
            </article>
          ))}
          <div ref={end} />
        </div>
      )}
      <Form methods={methods} onSubmit={handleSendMessage}>
        <label className={styles.elementlabel}>
          Сообщение
          <Textarea
            name="text"
            value={text}
            onChange={handleTextChange}
            required
            maxLength={2000}
            rows={3}
            disabled={disabled}
          />
        </label>
        <Button disabled={disabled || !text.trim()}>Отправить</Button>
      </Form>
    </div>
  );
};
