import { useEffect } from 'react';
import { useReadMarkers } from '@shared/model';
import { useLobbyContext } from './context';

export const useConversationReadMarkers = (visible: boolean) => {
  const { session, roomId, conversationId, messages } = useLobbyContext();
  const { seen, markRead } = useReadMarkers(session.user.id, roomId, 'chat');

  const currentIncoming =
    visible && conversationId
      ? messages?.messages.findLast((message) => message.sender.id !== session.user.id)?.id
      : undefined;

  useEffect(() => {
    if (currentIncoming) markRead(conversationId, currentIncoming);
  }, [conversationId, currentIncoming, markRead]);

  return { seen, currentIncoming };
};
