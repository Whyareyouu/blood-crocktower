import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerState } from '@shared/model';
import { useClientState } from '@shared/model';
import type {
  Conversation,
  ConversationList,
  GameView,
  MessageList,
  RoomList,
  RoomView,
  ServerMessage,
  Session,
} from '@shared/api';
import { api, APIError, change } from '@shared/api';
import { useEffect, useEffectEvent, useRef } from 'react';

const mergeMessages = (previous: MessageList | null, latest: MessageList): MessageList => {
  if (!previous) return latest;
  const known = new Set(previous.messages.map((message) => message.id));
  return {
    messages: [
      ...previous.messages,
      ...latest.messages.filter((message) => !known.has(message.id)),
    ],
    nextCursor: previous.nextCursor,
  };
};

export const useLobby = ({ session, onExpired }: { session: Session; onExpired: () => void }) => {
  const client = useQueryClient();
  const [rooms, setRooms] = useServerState<RoomList | null>(
    ['lobby', session.user.id, 'rooms'],
    null,
  );
  const [myRooms, setMyRooms] = useServerState<RoomList>(
    ['lobby', session.user.id, 'account-rooms'],
    {
      rooms: [],
    },
  );
  const [mine, setMine] = useServerState<string[]>(['lobby', session.user.id, 'mine'], []);
  const [archive, setArchive] = useServerState<RoomList>(['lobby', session.user.id, 'archive'], {
    rooms: [],
  });
  const [roomId, setRoomId] = useClientState('');
  const [room, setRoom] = useServerState<RoomView | null>(['lobby', session.user.id, 'room'], null);
  const [game, setGame] = useServerState<GameView | null | undefined>(
    ['lobby', session.user.id, 'game'],
    undefined,
  );
  const [conversations, setConversations] = useServerState<ConversationList>(
    ['lobby', session.user.id, 'conversations'],
    { conversations: [] },
  );
  const [conversationId, setConversationId] = useClientState('');
  const [messages, setMessages] = useServerState<MessageList | null>(
    ['lobby', session.user.id, 'messages'],
    null,
  );
  const [publicMessages, setPublicMessages] = useServerState<MessageList | null>(
    ['lobby', session.user.id, 'publicMessages'],
    null,
  );
  const [connection, setConnection] = useClientState('Подключаемся…');
  const [online, setOnline] = useClientState(false);
  const [error, setError] = useClientState('');
  const { mutateAsync: runAction, isPending: busy } = useMutation({
    mutationFn: (task: () => Promise<void>) => task(),
  });
  const [watchRoomId, setWatchRoomId] = useClientState('');
  const [retry, setRetry] = useClientState(0);
  const [connectionEpoch, setConnectionEpoch] = useClientState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const gameEpochRef = useRef(0);
  const locationRef = useRef({ roomId, conversationId });
  const sender = useRef<((type: string, payload: object) => void) | null>(null);

  const selectConversation = (id: string) => {
    if (id === locationRef.current.conversationId) return;
    locationRef.current.conversationId = id;
    setMessages(null);
    setConversationId(id);
  };

  const selectRoom = (id: string) => {
    if (id === locationRef.current.roomId)
      sender.current?.(id ? 'room.subscribe' : 'rooms.subscribe', id ? { roomId: id } : {});
    locationRef.current = { roomId: id, conversationId: '' };
    gameEpochRef.current++;
    setRoomId(id);
    setRoom(null);
    setGame(undefined);
    setConversationId('');
    setMessages(null);
    setPublicMessages(null);
    setConversations({ conversations: [] });
    setError('');
    window.history.replaceState(null, '', `${window.location.pathname}${id ? `#${id}` : ''}`);
    requestAnimationFrame(() =>
      (id ? heading.current : document.getElementById('rooms-title'))?.focus(),
    );
  };

  // Query dispatchers may change identity; subscriptions depend on account and location.
  const updateMembershipInEffect = useEffectEvent((list: RoomList) => {
    const previous = client.getQueryData<RoomList>(['lobby', session.user.id, 'account-rooms']);
    const finishedIds = list.rooms
      .filter((room) => room.state === 'finished')
      .map((room) => room.id)
      .sort()
      .join(',');
    const previousIds = previous?.rooms
      .filter((room) => room.state === 'finished')
      .map((room) => room.id)
      .sort()
      .join(',');
    if (finishedIds !== previousIds)
      void client.invalidateQueries({ queryKey: ['lobby', session.user.id, 'account-history'] });
    setMine(list.rooms.map((room) => room.id));
    setArchive({ rooms: list.rooms.filter((room) => room.state === 'finished') });
    client.setQueryData(['lobby', session.user.id, 'account-rooms'], list);
  });
  const setRoomInEffect = useEffectEvent(setRoom);
  const setGameInEffect = useEffectEvent(setGame);
  const setConversationsInEffect = useEffectEvent(setConversations);
  const setMessagesInEffect = useEffectEvent(setMessages);
  const setPublicMessagesInEffect = useEffectEvent(setPublicMessages);
  const setRoomsInEffect = useEffectEvent(setRooms);

  const rememberRoom = (room: RoomView['room']) => {
    if (!room.private || room.state === 'finished') return;
    setMyRooms((list) => ({
      rooms: [...list.rooms.filter((item) => item.id !== room.id), room],
    }));
  };

  const rememberRoomInEffect = useEffectEvent(rememberRoom);
  const onExpiredInEffect = useEffectEvent(onExpired);
  const selectRoomInEffect = useEffectEvent(selectRoom);
  const showStorytellerInvitation = useEffectEvent(setWatchRoomId);
  useEffect(() => {
    const controller = new AbortController();
    const invitation = window.location.hash.match(/^#storyteller\/([A-Za-z0-9_-]{1,128})$/)?.[1];
    if (invitation) showStorytellerInvitation(invitation);
    api<RoomList>('/users/me/rooms', { signal: controller.signal })
      .then((list) => {
        if (controller.signal.aborted) return;
        updateMembershipInEffect(list);
        const id = window.location.hash.slice(1);
        if (list.rooms.some((r) => r.id === id)) selectRoomInEffect(id);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          if (err instanceof APIError && err.status === 401) onExpiredInEffect();
          else setError('Не удалось восстановить ваши комнаты. Повторите подключение.');
        }
      });
    return () => controller.abort();
  }, [session.user.id, retry, setError]);
  useEffect(() => {
    if (roomId) sender.current?.('room.subscribe', { roomId });
    else sender.current?.('rooms.subscribe', {});
    if (conversationId) sender.current?.('conversation.subscribe', { conversationId });
  }, [roomId, conversationId]);
  useEffect(() => {
    if (!roomId) return;
    const controller = new AbortController();
    const epoch = gameEpochRef.current;
    api<GameView | null>(`/rooms/${roomId}/game`, { signal: controller.signal })
      .then((view) => {
        // Ответ первоначального GET не затирает более свежий снимок или команду.
        if (!controller.signal.aborted && epoch === gameEpochRef.current) setGameInEffect(view);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          if (err instanceof APIError && err.status === 401) onExpiredInEffect();
          else setError(err instanceof Error ? err.message : 'Не удалось загрузить партию.');
        }
      });
    return () => controller.abort();
  }, [roomId, connectionEpoch, setError]);
  useEffect(() => {
    let stopped = false,
      attempts = 0,
      socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout>;
    let heartbeat: ReturnType<typeof setInterval>;

    const send = (type: string, payload: object) => {
      if (socket?.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ version: 1, type, requestId: crypto.randomUUID(), payload }));
    };

    sender.current = send;

    const connect = () => {
      if (stopped) return;
      setConnection(attempts ? 'Восстанавливаем соединение…' : 'Подключаемся…');
      socket = new WebSocket(
        `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/v1/ws`,
        'blood.v1',
      );
      let lastPong = Date.now();
      const revisions = new Map<string, bigint>();
      socket.onopen = () => {
        if (stopped) return;
        attempts = 0;
        setOnline(true);
        setConnection('Соединение установлено');
        setPublicMessagesInEffect(null);
        setMessagesInEffect(null);
        setConnectionEpoch((value) => value + 1);
        send('rooms.subscribe', {});
        const current = locationRef.current;
        if (current.roomId) send('room.subscribe', { roomId: current.roomId });
        if (current.conversationId)
          send('conversation.subscribe', { conversationId: current.conversationId });
        heartbeat = setInterval(() => {
          if (Date.now() - lastPong > 60000) socket?.close();
          else send('ping', {});
        }, 25000);
      };
      socket.onmessage = (event) => {
        if (stopped) return;
        let message: ServerMessage;
        try {
          message = JSON.parse(event.data);
        } catch {
          socket?.close();
          return;
        }
        if (message.type === 'pong') {
          lastPong = Date.now();
          return;
        }
        if (message.type === 'error') {
          if (!message.requestId && message.payload.code === 'forbidden') selectRoomInEffect('');
          setError(message.payload.message);
          return;
        }
        if (!('viewRevision' in message.payload)) return;
        const key =
          message.type +
          ('roomId' in message.payload
            ? message.payload.roomId
            : 'conversationId' in message.payload
              ? message.payload.conversationId
              : '');
        const revision = BigInt(message.payload.viewRevision);
        if ((revisions.get(key) ?? BigInt(-1)) >= revision) return;
        revisions.set(key, revision);
        const current = locationRef.current;
        switch (message.type) {
          case 'rooms.snapshot':
            setRoomsInEffect(message.payload.view);
            void api<RoomList>('/users/me/rooms')
              .then((list) => {
                if (stopped) return;
                updateMembershipInEffect(list);
              })
              .catch(() => {});
            break;
          case 'room.snapshot':
            if (message.payload.roomId === current.roomId) {
              setRoomInEffect(message.payload.view);
              rememberRoomInEffect(message.payload.view.room);
            }
            break;
          case 'game.snapshot':
            if (message.payload.roomId === current.roomId) {
              gameEpochRef.current++;
              setGameInEffect(message.payload.view);
            }
            break;
          case 'room.messages.snapshot':
            if (message.payload.roomId === current.roomId)
              setPublicMessagesInEffect((previous) =>
                mergeMessages(previous, message.payload.view),
              );
            break;
          case 'room.conversations.snapshot':
            if (message.payload.roomId === current.roomId)
              setConversationsInEffect(message.payload.view);
            break;
          case 'conversation.snapshot':
            if (message.payload.conversationId === current.conversationId)
              setMessagesInEffect((previous) => mergeMessages(previous, message.payload.view));
            break;
        }
      };
      socket.onclose = (event) => {
        clearInterval(heartbeat);
        if (stopped) return;
        setOnline(false);
        if (event.code === 4401) {
          void api('/auth/session')
            .then(() => {
              if (!stopped) connect();
            })
            .catch(() => {
              if (!stopped) onExpiredInEffect();
            });
          return;
        }
        setConnection('Связь потеряна. Восстанавливаем соединение…');
        timer = setTimeout(
          connect,
          Math.min(30000, 1000 * 2 ** Math.min(attempts++, 5)) * (0.8 + Math.random() * 0.4),
        );
      };
      socket.onerror = () => socket?.close();
    };

    connect();
    return () => {
      stopped = true;
      sender.current = null;
      clearTimeout(timer);
      clearInterval(heartbeat);
      socket?.close();
    };
  }, [session.user.id, retry, setConnection, setOnline, setConnectionEpoch, setError]);

  const action = async (task: () => Promise<void>) => {
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setError('');
    try {
      await runAction(task);
    } catch (err) {
      if (err instanceof APIError && err.status === 401) onExpired();
      else setError(err instanceof Error ? err.message : 'Ошибка соединения. Повторите действие.');
    } finally {
      // Native disabled controls can lose focus while a command is pending.
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body) return;
        const destination = focused?.isConnected
          ? focused
          : (document.getElementById('game-title') ?? heading.current);
        destination?.focus({ preventScroll: true });
      });
    }
  };

  const join = async (id: string, password?: string) => {
    let joined = false;
    await action(async () => {
      const view = await change<RoomView>(
        `/rooms/${id}/members/me`,
        'PUT',
        password ? { password } : undefined,
      );
      rememberRoom(view.room);
      setMine((list) => [...new Set([...list, id])]);
      selectRoom(id);
      joined = true;
    });
    return joined;
  };

  const create = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    await action(async () => {
      const view = await change<RoomView>('/rooms', 'POST', {
        name: data.get('name'),
        script: data.get('script'),
        mode: data.get('mode'),
        capacity: Number(data.get('capacity')),
        password: data.get('password') ?? undefined,
      });
      rememberRoom(view.room);
      setMine((list) => [...list, view.room.id]);
      selectRoom(view.room.id);
      form.reset();
    });
  };

  const privateChat = async (userId: string) => {
    const existing = conversations.conversations.find((c) =>
      c.members.some((u) => u.id === userId),
    );
    if (existing) {
      selectConversation(existing.id);
      return;
    }
    await action(async () => {
      const c = await change<Conversation>(`/rooms/${roomId}/conversations`, 'POST', {
        participantId: userId,
      });
      if (locationRef.current.roomId !== roomId) return;
      setConversations((list) =>
        list.conversations.some((item) => item.id === c.id)
          ? list
          : { conversations: [...list.conversations, c] },
      );
      selectConversation(c.id);
    });
  };

  const me = room?.participants.find((p) => p.user.id === session.user.id);
  const manager = room?.room.creator.id === session.user.id;
  const waiting = room?.room.state === 'waiting';
  const blocked = busy || !online;

  const handleReconnect = () => {
    return setRetry((v) => v + 1);
  };

  return {
    watchRoomId,
    setWatchRoomId,
    connection,
    busy,
    online,
    handleReconnect,
    error,
    rooms,
    archive,
    mine,
    myRooms,
    blocked,
    selectRoom,
    join,
    action,
    change,
    create,
    roomId,
    room,
    heading,
    waiting,
    manager,
    privateChat,
    me,
    setMine,
    game,
    locationRef,
    gameEpochRef,
    setGame,
    conversationId,
    selectConversation,
    conversations,
    connectionEpoch,
    messages,
    publicMessages,
  };
};
