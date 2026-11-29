import { useRoleCatalog } from '@entities/role';
import type { GameGrimoire, GameView } from '@shared/api';
import { Button, Form, Input, Select, Text, Textarea, Title } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { registration, values } from '../../lib/helpers';
import { Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { RegistrationFields } from '../registration-fields';
import { RoleOptions } from '../role-options';

const storytellerTargets: Record<string, number> = {
  washerwoman: 2,
  librarian: 2,
  investigator: 2,
  grandmother: 1,
  gossip: 1,
  sweetheart: 1,
  sage: 2,
  eviltwin: 1,
  lunatic: 3,
  pixie: 1,
  puzzlemaster: 1,
  bountyhunter: 1,
  highpriestess: 1,
  king: 1,
  balloonist: 1,
  choirboy: 1,
  farmer: 1,
  steward: 1,
  knight: 2,
  noble: 3,
  barista: 1,
};
const numberedResults = new Set([
  'chef',
  'empath',
  'chambermaid',
  'clockmaker',
  'mathematician',
  'oracle',
  'juggler',
  'general',
  'barista',
  'harlot',
  'amnesiac',
]);
const booleanResults = new Set([
  'fortuneteller',
  'courtier',
  'professor',
  'assassin',
  'gossip',
  'flowergirl',
  'towncrier',
  'seamstress',
  'shugenja',
  'organgrinder',
  'harlot',
  'villageidiot',
]);
const roleResults = new Set([
  'washerwoman',
  'librarian',
  'investigator',
  'ravenkeeper',
  'undertaker',
  'grandmother',
  'pixie',
  'king',
  'alchemist',
  'boffin',
  'apprentice',
  'huntsman',
]);
const registrationRoles = new Set([
  'minioninfo',
  'demoninfo',
  'washerwoman',
  'librarian',
  'investigator',
  'chef',
  'empath',
  'fortuneteller',
  'ravenkeeper',
  'undertaker',
  'grandmother',
  'gambler',
  'professor',
  'clockmaker',
  'dreamer',
  'flowergirl',
  'towncrier',
  'oracle',
  'seamstress',
  'sage',
  'harlot',
  'shugenja',
  'king',
  'balloonist',
  'steward',
  'knight',
  'noble',
  'villageidiot',
  'bountyhunter',
]);
const additionalTargets: Record<string, string> = {
  imp: 'Перенаправление смерти',
  shabaloth: 'Кого воскресить',
  barber: 'Демон, выбравший обмен',
  vigormortis: 'Сосед для отравления',
  widow: 'Кого известить о Вдове',
  cultleader: 'Сосед, определяющий сторону',
  ojo: 'Игрок выбранной роли',
  kazali: 'Перенаправление смерти',
  yaggababble: 'Перенаправление смерти',
  nightwatchman: 'Кого показать как Ночного дозорного',
};

const booleanLabels: Record<string, string> = {
  courtier: 'Применить способность',
  professor: 'Применить способность',
  assassin: 'Применить способность',
  gossip: 'Утверждение Сплетницы истинно',
  organgrinder: 'Стать пьяным до заката',
  shugenja: 'По часовой стрелке',
  harlot: 'Игрок согласился раскрыть роль',
  villageidiot: 'Ответ «Добро»',
};

export const NightResolution = ({
  view,
  grimoire,
  disabled,
  send,
}: {
  view: GameView;
  grimoire: GameGrimoire;
  disabled: boolean;
  send: Send;
}) => {
  const { playableRoles, roleDescription, roleName } = useRoleCatalog();

  const step = grimoire.nightQueue?.[grimoire.nightIndex];
  if (!step) return <Text>Ночной порядок завершён. Можно перейти к рассвету.</Text>;
  const player = view.players.find((p) => p.id === step.playerId);
  const input = grimoire.nightChoice;
  const saved = grimoire.choices?.[input?.playerId ?? step.playerId];
  const choice =
    saved?.kind === 'night_choice' &&
    (saved.number === grimoire.nightIndex + 1 || (!saved.ability && saved.role === step.role))
      ? saved
      : undefined;
  const role = step.role;
  const targetCount =
    role === 'yaggababble' && view.phase === 'night'
      ? 3
      : (input?.action.targets ?? storytellerTargets[role] ?? 0);
  const hasRoleField =
    roleResults.has(role) ||
    (!!input?.action.role && !['evil_team', 'minions'].includes(input.action.role));
  const hasNumber = numberedResults.has(role);
  const hasBoolean = booleanResults.has(role);
  const choosesDrunk = role === 'sailor' || role === 'innkeeper';
  const additionalTarget = additionalTargets[role];
  const hasSuccessor = role === 'imp' || role === 'ojo';
  const hasText =
    view.phase === 'first_night' &&
    ['godfather', 'lunatic', 'yaggababble', 'mezepheles'].includes(role);

  const handleNightResolve = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    send({
      kind: 'night_resolve',
      playerId: step.playerId,
      targets: values(data, ['first', 'second', 'third']),
      text: String(data.get('text') ?? ''),
      targetId: String(data.get('targetId') ?? ''),
      successorId: String(data.get('successorId') ?? ''),
      role: String(data.get('role') ?? ''),
      number: Number(data.get('number')),
      yes: data.get('yes') === 'on',
      bluffs: values(data, ['dreamer-good', 'dreamer-evil']),
      registration: registration(data),
    });
  };

  return (
    <Form className={'grid gap-4'} onSubmit={handleNightResolve}>
      <Title as="h4" variant="subtitle">
        Ночной шаг {grimoire.nightIndex + 1} из {grimoire.nightQueue.length}: {player?.name} ·{' '}
        {roleName(step.role)}
      </Title>
      <Text>{roleDescription(step.role)}</Text>
      {input ? (
        <Text>
          Выбор игрока:{' '}
          {choice
            ? [
                ...(choice.targets ?? []).map((id) => view.players.find((p) => p.id === id)?.name),
                ...(choice.assignments ?? []).map(
                  ({ playerId, role }) =>
                    `${view.players.find((p) => p.id === playerId)?.name ?? '—'} — ${roleName(role)}`,
                ),
                ...(choice.roleChoices ?? []).map(roleName),
                choice.ability && choice.role ? roleName(choice.role) : undefined,
              ]
                .filter(Boolean)
                .join(', ') || 'без целей'
            : 'ещё не отправлен. При необходимости внесите выбор со слов игрока'}
          .
        </Text>
      ) : (
        <Text className="text-sm text-muted-foreground">Этот шаг разрешает Рассказчик.</Text>
      )}
      {targetCount > 0 && (
        <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4">
          {['first', 'second', 'third'].slice(0, targetCount).map((key, i) => (
            <label className="grid min-w-0 gap-2" key={key}>
              {targetCount === 1 ? 'Цель' : `Цель ${i + 1}`}
              <Select
                key={choice?.targets?.[i] ?? ''}
                name={key}
                defaultValue={choice?.targets?.[i] ?? ''}
                disabled={disabled}
              >
                <PlayerOptions view={view} optional />
              </Select>
            </label>
          ))}
        </div>
      )}
      {role === 'dreamer' && (
        <div
          className={'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'}
        >
          <label className={'my-4 grid min-w-0 gap-2'}>
            Добрая роль Сновидца
            <Select name="dreamer-good" required disabled={disabled}>
              <RoleOptions good />
            </Select>
          </label>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Злая роль Сновидца
            <Select name="dreamer-evil" required disabled={disabled}>
              {playableRoles
                .filter((r) => r.team === 'minion' || r.team === 'demon')
                .map((r) => (
                  <option value={r.id} key={r.id}>
                    {r.nameRu}
                  </option>
                ))}
            </Select>
          </label>
        </div>
      )}
      {hasRoleField && (
        <label className="grid min-w-0 gap-2">
          Узнанная или назначаемая роль
          <Select
            key={choice?.role ?? ''}
            name="role"
            defaultValue={choice?.ability ? choice.role || '' : ''}
            disabled={disabled}
          >
            <RoleOptions optional />
          </Select>
        </label>
      )}
      {hasNumber && (
        <label className="grid min-w-0 gap-2">
          Числовой результат
          <Input
            name="number"
            type="number"
            min={0}
            max={20}
            defaultValue={0}
            disabled={disabled}
          />
        </label>
      )}
      {hasBoolean && (
        <label className="flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5">
          <Input name="yes" type="checkbox" disabled={disabled} />
          {booleanLabels[role] ?? 'Ответ «да»'}
        </label>
      )}
      {choosesDrunk && (
        <label className="grid min-w-0 gap-2">
          Кто пьян
          <Select name="targetId" defaultValue="" disabled={disabled}>
            <PlayerOptions view={view} optional />
          </Select>
        </label>
      )}
      {(additionalTarget || hasSuccessor) && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-link">
            Дополнительные решения
          </summary>
          {additionalTarget && (
            <label className="my-4 grid min-w-0 gap-2">
              {additionalTarget}
              <Select name="targetId" defaultValue="" disabled={disabled}>
                <PlayerOptions view={view} optional />
              </Select>
            </label>
          )}
          {hasSuccessor && (
            <label className="my-4 grid min-w-0 gap-2">
              {role === 'imp' ? 'Преемник Беса' : 'Перенаправление смерти'}
              <Select name="successorId" defaultValue="" disabled={disabled}>
                <PlayerOptions view={view} optional />
              </Select>
            </label>
          )}
        </details>
      )}
      {registrationRoles.has(role) && (
        <RegistrationFields grimoire={grimoire} chef={role === 'chef'} />
      )}
      {hasText && (
        <label className="grid min-w-0 gap-2">
          Адресный результат или фраза
          <Textarea name="text" rows={3} maxLength={2000} disabled={disabled} />
        </label>
      )}
      <Button disabled={disabled}>Разрешить этот ночной шаг</Button>
    </Form>
  );
};
