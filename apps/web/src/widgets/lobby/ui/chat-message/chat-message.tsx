import type { Message as ChatEntry } from '@shared/api';
import { Message, MessageContent, MessageHeader, Text } from '@shared/ui';

export const ChatMessage = ({ entry }: { entry: ChatEntry }) => (
  <Message className="mb-3 last:mb-0">
    <MessageContent className="gap-1 rounded-lg bg-muted px-3 py-2">
      <MessageHeader>
        <Text className="m-0 text-sm text-muted-foreground">
          <strong>{entry.sender.login}</strong> ·{' '}
          <time dateTime={entry.sentAt}>
            {new Date(entry.sentAt).toLocaleTimeString('ru', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </time>
        </Text>
      </MessageHeader>
      <Text className="m-0 whitespace-pre-wrap">{entry.text}</Text>
    </MessageContent>
  </Message>
);
