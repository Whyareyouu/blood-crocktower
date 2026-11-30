import { describeRoleAbility, type Role } from '@entities/role';
import type { GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { Send } from '../../model/types';

export const FabledControl = ({
  r,
  disabled,
  view,
  send,
}: {
  r: Role;
  disabled: boolean;
  view: GameView;
  send: Send;
}) => {
  const handleFabled = () => {
    return send({ kind: 'fabled', role: r.id, yes: !view.fabled?.includes(r.id) });
  };

  return (
    <div>
      <Text>
        <strong>{r.nameRu}</strong>. {describeRoleAbility(r)}
      </Text>
      <Button
        disabled={disabled}
        aria-pressed={view.fabled?.includes(r.id) ?? false}
        onClick={handleFabled}
      >
        {view.fabled?.includes(r.id) ? 'Убрать' : 'Добавить'} {r.nameRu}
      </Button>
    </div>
  );
};
