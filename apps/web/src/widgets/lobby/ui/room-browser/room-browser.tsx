import styles from './style.module.css';
import { Title } from '@shared/ui';
import { Button, Form, Input, Select, Text } from '@shared/ui';
import type { ChangeEvent } from 'react';
import { modes, scripts, states } from '../../lib/constants';
import { useLobbyContext } from '../../model/context';
import { RoomCard } from '../room-card';

export const RoomBrowser = () => {
  const {
    search,
    setSearch,
    script,
    setScript,
    mode,
    setMode,
    state,
    setState,
    available,
    setAvailable,
    onlyMine,
    setOnlyMine,
    rooms,
    filtered,
    archive,
    blocked,
    create,
  } = useLobbyContext();

  const handleSearch = (e: ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    return setSearch(e.target.value);
  };

  const handleScript = (e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setScript(e.target.value);
  };

  const handleMode = (e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setMode(e.target.value);
  };

  const handleState = (e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setState(e.target.value);
  };

  const handleAvailable = (e: ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    return setAvailable(e.target.checked);
  };

  const handleOnlyMine = (e: ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    return setOnlyMine(e.target.checked);
  };

  return (
    <section className={styles.elementsection} aria-labelledby="rooms-title">
      <Title as="h2" variant="section" id="rooms-title">
        Комнаты
      </Title>
      <div className={styles['filters']}>
        <label className={styles.elementlabel}>
          Поиск
          <Input
            value={search}
            onChange={handleSearch}
            placeholder="Название комнаты"
            maxLength={80}
          />
        </label>
        <label className={styles.elementlabel}>
          Сценарий
          <Select value={script} onChange={handleScript}>
            <option value="">Все сценарии</option>
            {Object.entries(scripts).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <label className={styles.elementlabel}>
          Ведение
          <Select value={mode} onChange={handleMode}>
            <option value="">Любое</option>
            {Object.entries(modes).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <label className={styles.elementlabel}>
          Состояние
          <Select value={state} onChange={handleState}>
            <option value="">Все действующие</option>
            {Object.entries(states)
              .filter(([id]) => id !== 'finished')
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </Select>
        </label>
      </div>
      <div className={styles['toolbar']}>
        <label className={[styles.elementlabel, styles['check']].filter(Boolean).join(' ')}>
          <Input type="checkbox" checked={available} onChange={handleAvailable} />
          Есть места
        </label>
        <label className={[styles.elementlabel, styles['check']].filter(Boolean).join(' ')}>
          <Input type="checkbox" checked={onlyMine} onChange={handleOnlyMine} />
          Мои комнаты
        </label>
      </div>
      {rooms === null ? (
        <Text role="status">Загружаем комнаты…</Text>
      ) : filtered?.length === 0 ? (
        <Text>Комнат не найдено. Измените фильтры или создайте свою.</Text>
      ) : (
        <ul className={styles['room-grid']}>
          {filtered?.map((r) => (
            <RoomCard key={r.id} r={r} />
          ))}
        </ul>
      )}
      <details className={styles['create-room']}>
        <summary className={styles.elementsummary}>Создать публичную комнату</summary>
        <Form onSubmit={create}>
          <label className={styles.elementlabel}>
            Название
            <Input name="name" required maxLength={80} />
          </label>
          <label className={styles.elementlabel}>
            Сценарий
            <Select name="script">
              {Object.entries(scripts).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </label>
          <label className={styles.elementlabel}>
            Ведение
            <Select name="mode">
              {Object.entries(modes).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </label>
          <label className={styles.elementlabel}>
            Мест для игроков
            <Input type="number" name="capacity" required min={5} max={20} defaultValue={15} />
          </label>
          <Text className={styles['field-help']}>
            Без пароля. Человек-Рассказчик не занимает место игрока. В программном режиме создатель
            получает обычную роль и управляет темпом партии без доступа к чужим секретам.
            Неоднозначные вопросы сохраняют партию на паузе.
          </Text>
          <Button disabled={blocked}>Создать комнату</Button>
        </Form>
      </details>
      <details className={styles['create-room']}>
        <summary className={styles.elementsummary}>
          Мои завершённые партии ({archive.rooms.length})
        </summary>
        <Text>Итоги, публичная история и ваши личные беседы сохраняются после завершения.</Text>
        {archive.rooms.length ? (
          <ul className={styles['room-grid']}>
            {archive.rooms.map((r) => (
              <RoomCard key={r.id} r={r} />
            ))}
          </ul>
        ) : (
          <Text>Завершённых партий пока нет.</Text>
        )}
      </details>
    </section>
  );
};
