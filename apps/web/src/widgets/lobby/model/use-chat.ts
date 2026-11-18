import type { Message, MessageList } from "@/shared/api";
import { api } from "@/shared/api";
import type { ChangeEvent, SubmitEvent } from "react";
import { useEffect, useRef, useState } from "react";
export function useChat({ list, path, action, change }: {
    list: MessageList | null;
    path: string;
    action: (task: () => Promise<void>) => Promise<void>;
    change: <T>(path: string, method?: string, body?: object) => Promise<T>;
}) {
    const [text, setText] = useState("");
    const [history, setHistory] = useState<Message[]>([]);
    const [cursor, setCursor] = useState<string | undefined>();
    const [loadedHistory, setLoadedHistory] = useState(false);
    const end = useRef<HTMLDivElement>(null);
    const cursorValue = loadedHistory ? cursor : list?.nextCursor;
    const displayed = [...history, ...(list?.messages ?? [])].filter((message, i, all) => all.findIndex((other) => other.id === message.id) === i);
    const lastMessageId = list?.messages.at(-1)?.id;
    useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lastMessageId]);
    function handleLoadHistory() {
        if (!cursorValue)
            return;
        return void action(async () => {
            const older = await api<MessageList>(`${path}?cursor=${encodeURIComponent(cursorValue)}`);
            setHistory((items) => [...older.messages, ...items]);
            setCursor(older.nextCursor);
            setLoadedHistory(true);
        });
    }
    function handleSendMessage(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); if (!text.trim())
        return; void action(async () => { await change(path, "POST", { text }); setText(""); }); }
    function handleTextChange(e: ChangeEvent<HTMLTextAreaElement, HTMLTextAreaElement>) { return setText(e.target.value); }
    return { cursorValue, handleLoadHistory, displayed, end, handleSendMessage, text, handleTextChange };
}
