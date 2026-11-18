import styles from './style.module.css';
import { Form } from '@shared/ui';
import { useClientState } from '@shared/model';
import { useRoleCatalog } from '@entities/role';
import type { GameCommand, GameView, RoomView } from '@shared/api';
import { Button, Input, Select, Text, Textarea } from '@shared/ui';
import type { ChangeEvent, SubmitEvent } from 'react';
import {} from 'react';
import { registration, values } from '../../lib/helpers';
import { Send } from '../../model/types';
import { FabledControl } from '../fabled-control';
import { PlayerOptions } from '../player-options';
import { RegistrationFields } from '../registration-fields';
import { RoleOptions } from '../role-options';
import { TravellerAdmission } from '../traveller-admission';

export const StorytellerTools = ({
  room,
  view,
  disabled,
  send,
}: {
  room: RoomView;
  view: GameView;
  disabled: boolean;
  send: Send;
}) => {
  const { fabledRoles, playableRoles, roleDescription, travelerRoles } = useRoleCatalog();

  const [kind, setKind] = useClientState<GameCommand['kind']>('traveler_action');
  const [role, setRole] = useClientState('');

  const actions: [GameCommand['kind'], string][] = [
    ['traveler_action', 'Способность Странника'],
    ['fabled_action', 'Способность Сказочника'],
    ['resolve_ability', 'Ответ Художнику / Учёному'],
    ['reaction', 'Немедленная реакция персонажа'],
    ['madness', 'Нарушение помешательства'],
    ['arbitrary_deaths', 'Смерти после создания Демона Ведьмой'],
    ['abnormal', 'Ненормальный результат для Математика'],
    ['bmr_resolve', 'Решение о смерти Лудильщика / Миротворца'],
  ];
  const roles =
    kind === 'traveler_action'
      ? travelerRoles
      : kind === 'fabled_action'
        ? fabledRoles
        : playableRoles;

  const handleFiddlerResolve = () => {
    return send({ kind: 'fiddler_resolve' });
  };

  if (view.phase === 'fiddler')
    return (
      <div className={styles['storyteller-tools']}>
        <Text>Игроки голосуют в состязании Скрипача. Остальные способности приостановлены.</Text>
        <Button disabled={disabled} onClick={handleFiddlerResolve}>
          Завершить выбор Скрипача и определить победителя
        </Button>
      </div>
    );

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({
      kind,
      playerId: String(data.get('playerId') ?? ''),
      targetId: String(data.get('targetId') ?? ''),
      role: String(data.get('role') ?? ''),
      targets:
        kind === 'arbitrary_deaths'
          ? data.getAll('arbitrary-targets').map(String)
          : kind === 'fabled_action' && role === 'duchess' && data.getAll('visitors').length
            ? data.getAll('visitors').map(String)
            : values(data, ['first', 'second', 'third']),
      text:
        kind === 'fabled_action' && role === 'fibbin' && data.get('replacement-kind') === 'role'
          ? String(data.get('replacement-role') ?? '')
          : String(data.get('text') ?? ''),
      number: Number(data.get('number') ?? 0),
      yes: data.get('yes') === 'on',
      registration:
        kind === 'resolve_ability'
          ? {
              truth: String(data.get('truth') ?? 'false'),
              first: String(data.get('truth-first') ?? 'false'),
              second: String(data.get('truth-second') ?? 'false'),
            }
          : kind === 'fabled_action' && role === 'fibbin'
            ? { kind: String(data.get('replacement-kind') ?? 'text') }
            : registration(data),
    });
  };

  const handleKind = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    setKind(event.target.value as GameCommand['kind']);
    setRole('');
  };

  const handleRole = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setRole(event.target.value);
  };

  return (
    <div className={styles['storyteller-tools']}>
      {room.travellerRequests.length > 0 && (
        <details open>
          <summary className={styles.elementsummary}>Принять Странника</summary>
          <Text>
            Публична только роль. Сторону видят Странник и Рассказчик. Злой Странник узнаёт Демона.
          </Text>
          {room.travellerRequests.map((request) => (
            <TravellerAdmission
              key={request.user.id}
              request={request}
              send={send}
              disabled={disabled}
            />
          ))}
        </details>
      )}
      <details>
        <summary className={styles.elementsummary}>Сказочники</summary>
        <Text>
          Сказочник меняет правила стола и объявляется публично. Решения, зависящие от поведения
          людей, подтверждает Рассказчик.
        </Text>
        {fabledRoles.map((r) => (
          <FabledControl key={r.id} r={r} disabled={disabled} view={view} send={send} />
        ))}
      </details>
      <details>
        <summary className={styles.elementsummary}>
          Разрешить особую способность или последствие
        </summary>
        <Form key={kind} onSubmit={handleSubmit}>
          <label className={styles.elementlabel}>
            Решение
            <Select value={kind} onChange={handleKind} disabled={disabled}>
              {actions.map(([id, name]) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
            </Select>
          </label>
          <label className={styles.elementlabel}>
            Чей персонаж / получатель информации
            <Select name="playerId" disabled={disabled}>
              <PlayerOptions view={view} optional />
            </Select>
          </label>
          <label className={styles.elementlabel}>
            Способность персонажа
            <Select name="role" value={role} onChange={handleRole} disabled={disabled}>
              <option value="">Не требуется</option>
              {roles.map((r) => (
                <option value={r.id} key={r.id}>
                  {r.nameRu}
                </option>
              ))}
            </Select>
          </label>
          <Text>{roleDescription(role)}</Text>
          <label className={styles.elementlabel}>
            Цель последствия / штрафа
            <Select name="targetId" disabled={disabled}>
              <PlayerOptions view={view} optional />
            </Select>
          </label>
          <div className={styles['game-grid']}>
            {['first', 'second', 'third'].map((key, index) => (
              <label className={styles.elementlabel} key={key}>
                Цель {index + 1}
                <Select name={key} disabled={disabled}>
                  <PlayerOptions view={view} optional />
                </Select>
              </label>
            ))}
          </div>
          {kind === 'fabled_action' && role === 'fibbin' && (
            <label className={styles.elementlabel}>
              Какую информацию заменить
              <Select name="replacement-kind" disabled={disabled}>
                <option value="number">Число</option>
                <option value="boolean">Ответ да / нет</option>
                <option value="role">Узнанная роль</option>
                <option value="text">Текст</option>
                <option value="pair">Пара игроков</option>
              </Select>
            </label>
          )}
          {kind === 'fabled_action' && role === 'fibbin' && (
            <label className={styles.elementlabel}>
              Ложная узнанная роль (при замене роли)
              <Select name="replacement-role" disabled={disabled}>
                <RoleOptions />
              </Select>
            </label>
          )}
          {kind === 'arbitrary_deaths' && (
            <label className={styles.elementlabel}>
              Игроки, которые умирают этой ночью
              <Select
                name="arbitrary-targets"
                multiple
                size={Math.min(view.players.length, 8)}
                disabled={disabled}
              >
                {view.players
                  .filter((p) => p.alive)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            </label>
          )}
          {kind === 'fabled_action' && role === 'duchess' && (
            <Text className={styles['field-help']}>
              Днём запишите посетителей. Следующей ночью выберите одного из них в поле получателя,
              укажите ложное число 0–3 и примените решение: остальные двое получат истинное число.
            </Text>
          )}
          {kind === 'fabled_action' &&
            role === 'duchess' &&
            ['day', 'nominations', 'voting', 'execution'].includes(view.phase) && (
              <label className={styles.elementlabel}>
                Посетители Герцогини (днём)
                <Select
                  name="visitors"
                  multiple
                  size={Math.min(view.players.length, 8)}
                  disabled={disabled}
                >
                  {view.players.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </label>
            )}
          {kind === 'resolve_ability' && (
            <>
              <Text className={styles['field-help']}>
                Для Художника запишите вопрос и его фактическую истинность; отметка «Да» задаёт
                выданный ответ при опьянении, отравлении или Вортоксе. Для Учёного запишите ровно
                два утверждения на разных строках и оцените каждое.
              </Text>
              {[
                ['truth', 'Истинность вопроса Художника'],
                ['truth-first', 'Первое утверждение Учёного'],
                ['truth-second', 'Второе утверждение Учёного'],
              ].map(([id, label]) => (
                <label className={styles.elementlabel} key={id}>
                  {label}
                  <Select name={id} disabled={disabled}>
                    <option value="true">Истина</option>
                    <option value="false">Ложь</option>
                  </Select>
                </label>
              ))}
            </>
          )}
          {view.grimoire && <RegistrationFields grimoire={view.grimoire} />}
          <label className={styles.elementlabel}>
            Информация, заявление или пояснение
            <Textarea name="text" maxLength={2000} rows={3} disabled={disabled} />
          </label>
          <label className={styles.elementlabel}>
            Число
            <Input
              name="number"
              type="number"
              min={kind === 'fabled_action' && role === 'sentinel' ? -1 : 0}
              max={20}
              defaultValue={0}
              disabled={disabled}
            />
          </label>
          <label className={[styles.elementlabel, styles['check']].filter(Boolean).join(' ')}>
            <Input name="yes" type="checkbox" disabled={disabled} />
            Да / подтверждено / применить последствие
          </label>
          <Button disabled={disabled}>Применить решение Рассказчика</Button>
        </Form>
      </details>
    </div>
  );
};
