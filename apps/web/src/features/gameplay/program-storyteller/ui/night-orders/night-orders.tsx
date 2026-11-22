import { useRoleCatalog } from '@entities/role';
import type { GameNightAction, GameView, Script } from '@shared/api';
import { Button, Form, Select } from '@shared/ui';
import { useId } from 'react';
import type { SubmitEvent } from 'react';
import { RoleOptions } from '../../../ui/role-options';
import type { Send } from '../../model/types';

export const NightAbility = ({
  action,
  view,
  userId,
  script,
  disabled,
  send,
}: {
  action: GameNightAction;
  view: GameView;
  userId: string;
  script: Script;
  disabled: boolean;
  send: Send;
}) => {
  const { roleName, scriptRoles } = useRoleCatalog();
  const fieldId = useId();

  const fields = Array.from({ length: action.targets }, (_, i) => i + 1);
  const players = view.players.filter((player) => {
    if (player.exiled) return false;
    if (action.role === 'minions') {
      return player.id !== userId && player.alive && !player.travelerRole;
    }
    switch (action.ability) {
      case 'monk':
      case 'butler':
      case 'seamstress':
      case 'bureaucrat':
      case 'thief':
        return player.id !== userId;
      case 'dreamer':
        return player.id !== userId && !player.travelerRole;
      case 'chambermaid':
        return player.id !== userId && player.alive;
      case 'sailor':
      case 'innkeeper':
      case 'devilsadvocate':
      case 'snakecharmer':
      case 'harlot':
      case 'huntsman':
      case 'lycanthrope':
        return player.alive;
      case 'summoner':
        return player.alive && !player.travelerRole;
      case 'professor':
      case 'bonecollector':
        return !player.alive;
      default:
        return true;
    }
  });

  const handleUse = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (action.role === 'evil_team') {
      const roleChoices = fields.map((n) => String(data.get(`evil-${n}`) ?? '')).filter(Boolean);
      if (roleChoices.length) send({ kind: 'night_choice', ability: action.ability, roleChoices });
      return;
    }
    const targets = fields.map((n) => String(data.get(`target-${n}`) ?? ''));
    if (action.role === 'minions') {
      const assignments = fields.map((n) => ({
        playerId: targets[n - 1],
        role: String(data.get(`minion-${n}`) ?? ''),
      }));
      send({ kind: 'night_choice', ability: action.ability, assignments });
      return;
    }
    const role = action.role ? String(data.get('role') ?? '') : undefined;
    send({
      kind: 'night_choice',
      ability: action.ability,
      targets,
      role,
      yes: action.ability === 'organgrinder' ? true : undefined,
    });
  };

  const handleSkip = () => send({ kind: 'night_choice', ability: action.ability });

  return (
    <Form onSubmit={handleUse} className="grid gap-4">
      {action.role === 'evil_team' && (
        <fieldset className="grid gap-3">
          <legend>Выберите одного Демона или роли Приспешников</legend>
          {fields.map((n) => (
            <label key={n} className="grid gap-2">
              Роль {n}
              <Select name={`evil-${n}`} disabled={disabled} defaultValue="">
                <option value="">Пропустить</option>
                {action.roleOptions?.map((role) => (
                  <option key={role} value={role}>
                    {roleName(role)}
                  </option>
                ))}
              </Select>
            </label>
          ))}
        </fieldset>
      )}
      {action.role !== 'evil_team' &&
        fields.map((n) => (
          <div key={n} className="grid gap-2">
            <label htmlFor={`${fieldId}-target-${n}`}>
              {action.targets === 1 ? 'Цель' : `Цель ${n}`}
            </label>
            <Select
              id={`${fieldId}-target-${n}`}
              name={`target-${n}`}
              required
              defaultValue=""
              disabled={disabled}
            >
              <option value="" disabled>
                Выберите игрока
              </option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            {action.role === 'minions' && (
              <>
                <label htmlFor={`${fieldId}-minion-${n}`}>Роль Приспешника</label>
                <Select
                  id={`${fieldId}-minion-${n}`}
                  name={`minion-${n}`}
                  required
                  defaultValue=""
                  disabled={disabled}
                >
                  <option value="" disabled>
                    Выберите роль
                  </option>
                  {action.roleOptions?.map((role) => (
                    <option key={role} value={role}>
                      {roleName(role)}
                    </option>
                  ))}
                </Select>
              </>
            )}
          </div>
        ))}
      {action.role && action.role !== 'minions' && action.role !== 'evil_team' && (
        <div className="grid gap-2">
          <label htmlFor={`${fieldId}-role`}>
            {action.ability === 'gambler' ? 'Предполагаемая роль' : 'Роль'}
          </label>
          <Select id={`${fieldId}-role`} name="role" required defaultValue="" disabled={disabled}>
            <option value="" disabled>
              Выберите роль
            </option>
            {action.roleOptions ? (
              action.roleOptions.map((role) => (
                <option key={role} value={role}>
                  {roleName(role)}
                </option>
              ))
            ) : action.ability === 'pithag' || action.ability === 'ojo' ? (
              scriptRoles(script).map((role) => (
                <option key={role.id} value={role.id}>
                  {role.nameRu}
                </option>
              ))
            ) : (
              <RoleOptions
                good={action.role === 'good'}
                script={action.role === 'good' ? script : undefined}
              />
            )}
          </Select>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button disabled={disabled || players.length < action.targets}>
          {action.ability === 'organgrinder' ? 'Стать пьяным до заката' : 'Применить'}
        </Button>
        {action.optional && (
          <Button type="button" variant="outline" onClick={handleSkip} disabled={disabled}>
            {action.ability === 'po'
              ? 'Накопить силу'
              : action.ability === 'organgrinder'
                ? 'Остаться трезвым'
                : 'Пропустить'}
          </Button>
        )}
      </div>
    </Form>
  );
};
