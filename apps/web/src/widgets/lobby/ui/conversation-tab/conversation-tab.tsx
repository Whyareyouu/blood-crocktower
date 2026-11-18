import type { Conversation } from '@shared/api';
import { Button } from '@shared/ui';
import { useLobbyContext } from '../../model/context';

export const ConversationTab = ({ c }: { c: Conversation }) => {
  const { conversationId, setMessages, setConversationId, session } = useLobbyContext();

  const handleSelectConversation = () => {
    if (c.id !== conversationId) setMessages(null);
    setConversationId(c.id);
  };

  return (
    <Button aria-pressed={conversationId === c.id} onClick={handleSelectConversation}>
      С{' '}
      {c.members
        .filter((u) => u.id !== session.user.id)
        .map((u) => u.login)
        .join(', ')}
    </Button>
  );
};
