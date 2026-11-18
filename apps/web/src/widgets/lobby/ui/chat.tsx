import type { MessageList } from "@/shared/api";
import { Button, Heading3, Text, Textarea } from "@/shared/ui";
import { useChat } from "../model/use-chat";
export function Chat({ title, list, disabled, path, action, change }: {
    title: string;
    list: MessageList | null;
    disabled: boolean;
    path: string;
    action: (task: () => Promise<void>) => Promise<void>;
    change: <T>(path: string, method?: string, body?: object) => Promise<T>;
}) {
    const { cursorValue, handleLoadHistory, displayed, end, handleSendMessage, text, handleTextChange } = useChat({ list, path, action, change });
    return <div className="chat">
    <Heading3>{title}</Heading3>
    {cursorValue && <Button disabled={disabled} onClick={handleLoadHistory}>Загрузить более ранние сообщения</Button>}
    {list === null ? <Text role="status">Загружаем сообщения…</Text> : <div className="messages" role="log" aria-label={title} aria-live="polite" aria-relevant="additions">
      {displayed.length === 0 && <Text>Сообщений пока нет.</Text>}
      {displayed.map((m) => <article key={m.id}><Text className="message-meta"><strong>{m.sender.login}</strong> · <time dateTime={m.sentAt}>{new Date(m.sentAt).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" })}</time></Text><Text className="message-text">{m.text}</Text></article>)}<div ref={end}/>
    </div>}
    <form onSubmit={handleSendMessage}>
      <label>Сообщение<Textarea value={text} onChange={handleTextChange} required maxLength={2000} rows={3} disabled={disabled}/></label>
      <Button disabled={disabled || !text.trim()}>Отправить</Button>
    </form>
  </div>;
}
