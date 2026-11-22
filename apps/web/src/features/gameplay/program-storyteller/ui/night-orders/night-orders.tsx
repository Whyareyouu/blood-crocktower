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
        return player.alive;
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
    const targets = fields.map((n) => String(data.get(`target-${n}`) ?? ''));
    const role = action.role ? String(data.get('role') ?? '') : undefined;
    send({ kind: 'night_choice', ability: action.ability, targets, role });
  };

  const handleSkip = () => send({ kind: 'night_choice', ability: action.ability });

  return (
    <Form onSubmit={handleUse} className="grid gap-4">
      {fields.map((n) => (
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
        </div>
      ))}
      {action.role && (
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
            ) : action.ability === 'pithag' ? (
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
        <Button disabled={disabled || players.length < action.targets}>Применить</Button>
        {action.optional && (
          <Button type="button" variant="outline" onClick={handleSkip} disabled={disabled}>
            {action.ability === 'po' ? 'Накопить силу' : 'Пропустить'}
          </Button>
        )}
      </div>
    </Form>
  );
};
