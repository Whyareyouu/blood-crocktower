import type { Conversation, MessageList, Session } from "@/shared/api";
import { Button } from "@/shared/ui";
import type { Dispatch, SetStateAction } from "react";
export function ConversationTab({ c, conversationId, setMessages, setConversationId, session }: {
    c: Conversation;
    conversationId: string;
    setMessages: Dispatch<SetStateAction<MessageList | null>>;
    setConversationId: Dispatch<SetStateAction<string>>;
    session: Session;
}) {
    function handleSelectConversation() { if (c.id !== conversationId)
        setMessages(null); setConversationId(c.id); }
    return (<Button aria-pressed={conversationId === c.id} onClick={handleSelectConversation}>С {c.members.filter((u) => u.id !== session.user.id).map((u) => u.login).join(", ")}</Button>);
}
