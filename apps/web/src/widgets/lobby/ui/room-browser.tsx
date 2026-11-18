import type { RoomList, RoomSummary } from "@/shared/api";
import { Button, Heading2, Input, Select, Text } from "@/shared/ui";
import type { ChangeEvent, Dispatch, FormEvent, SetStateAction } from "react";
import { modes, scripts, states } from "../lib/constants";
import { RoomCard } from "./room-card";
export function RoomBrowser({ search, setSearch, script, setScript, mode, setMode, state, setState, available, setAvailable, onlyMine, setOnlyMine, rooms, filtered, mine, blocked, selectRoom, join, action, applications, change, setApplications, create }: {
    search: string;
    setSearch: Dispatch<SetStateAction<string>>;
    script: string;
    setScript: Dispatch<SetStateAction<string>>;
    mode: string;
    setMode: Dispatch<SetStateAction<string>>;
    state: string;
    setState: Dispatch<SetStateAction<string>>;
    available: boolean;
    setAvailable: Dispatch<SetStateAction<boolean>>;
    onlyMine: boolean;
    setOnlyMine: Dispatch<SetStateAction<boolean>>;
    rooms: RoomList | null;
    filtered: RoomSummary[] | undefined;
    mine: string[];
    blocked: boolean;
    selectRoom: (id: string) => void;
    join: (id: string) => Promise<void>;
    action: (task: () => Promise<void>) => Promise<void>;
    applications: string[];
    change: <T>(path: string, method?: string, body?: object | undefined) => Promise<T>;
    setApplications: Dispatch<SetStateAction<string[]>>;
    create: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
    function handleSearch(e: ChangeEvent<HTMLInputElement, HTMLInputElement>) { return setSearch(e.target.value); }
    function handleScript(e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setScript(e.target.value); }
    function handleMode(e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setMode(e.target.value); }
    function handleState(e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) { return setState(e.target.value); }
    function handleAvailable(e: ChangeEvent<HTMLInputElement, HTMLInputElement>) { return setAvailable(e.target.checked); }
    function handleOnlyMine(e: ChangeEvent<HTMLInputElement, HTMLInputElement>) { return setOnlyMine(e.target.checked); }
    return (<section aria-labelledby="rooms-title">
      <Heading2 id="rooms-title">Комнаты</Heading2>
      <div className="filters">
        <label>Поиск<Input value={search} onChange={handleSearch} placeholder="Название комнаты" maxLength={80}/></label>
        <label>Сценарий<Select value={script} onChange={handleScript}><option value="">Все сценарии</option>{Object.entries(scripts).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>
        <label>Ведение<Select value={mode} onChange={handleMode}><option value="">Любое</option>{Object.entries(modes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>
        <label>Состояние<Select value={state} onChange={handleState}><option value="">Все действующие</option>{Object.entries(states).filter(([id]) => id !== "finished").map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>
      </div>
      <div className="toolbar"><label className="check"><Input type="checkbox" checked={available} onChange={handleAvailable}/>Есть места</label><label className="check"><Input type="checkbox" checked={onlyMine} onChange={handleOnlyMine}/>Мои комнаты</label></div>
      {rooms === null ? <Text role="status">Загружаем комнаты…</Text> : filtered?.length === 0 ? <Text>Комнат не найдено. Измените фильтры или создайте свою.</Text> : <ul className="room-grid">{filtered?.map((r) => <RoomCard key={r.id} r={r} mine={mine} blocked={blocked} selectRoom={selectRoom} join={join} action={action} applications={applications} change={change} setApplications={setApplications}/>)}</ul>}
      <details className="create-room"><summary>Создать публичную комнату</summary><form onSubmit={create}>
        <label>Название<Input name="name" required maxLength={80}/></label>
        <label>Сценарий<Select name="script">{Object.entries(scripts).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>
        <label>Ведение<Select name="mode">{Object.entries(modes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select></label>
        <label>Мест для игроков<Input type="number" name="capacity" required min={5} max={20} defaultValue={15}/></label>
        <Text className="field-help">Без пароля. Человек-Рассказчик не занимает место игрока. В программном режиме создатель получает обычную роль и управляет темпом партии без доступа к чужим секретам. Неоднозначные вопросы сохраняют партию на паузе.</Text>
        <Button disabled={blocked}>Создать комнату</Button>
      </form></details>
    </section>);
}
