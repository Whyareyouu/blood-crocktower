import type { Message as ChatEntry } from '@shared/api';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Message,
  MessageContent,
  MessageHeader,
  Text,
} from '@shared/ui';

export const ChatMessage = ({
  entry,
  compact = false,
  avatarUrl,
}: {
  entry: ChatEntry;
  compact?: boolean;
  avatarUrl?: string;
}) => (
  <Message className="mb-3 gap-2 last:mb-0">
    {compact && (
      <Avatar aria-hidden="true" className="mt-0.5 size-7 shrink-0 border border-(--border)">
        {avatarUrl && <AvatarImage src={avatarUrl} alt="" />}
        <AvatarFallback>{entry.sender.login.slice(0, 1).toLocaleUpperCase('ru')}</AvatarFallback>
      </Avatar>
    )}
    <MessageContent className={compact ? 'gap-0.5' : 'gap-1 rounded-lg bg-muted px-3 py-2'}>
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
      <Text className={compact ? 'm-0 text-sm whitespace-pre-wrap' : 'm-0 whitespace-pre-wrap'}>
        {entry.text}
      </Text>
    </MessageContent>
  </Message>
);
