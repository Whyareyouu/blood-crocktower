import { Form } from '@shared/ui';
import { useForm, useWatch } from 'react-hook-form';
import { useRoleCatalog } from '@entities/role';
import type { GameStatement, GameView } from '@shared/api';
import { Button, Input, Select } from '@shared/ui';
import type { ChangeEvent, SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { PlayerSelect } from '../player-select';

export const StatementForm = ({
  send,
  disabled,
  ability,
  view,
}: {
  send: Send;
  disabled: boolean;
  ability: 'savant' | 'gossip';
  view: GameView;
}) => {
  const { playableRoles } = useRoleCatalog();

  const methods = useForm<{ kinds: GameStatement['kind'][]; compound: boolean }>({
    shouldUseNativeValidation: true,
    defaultValues: { kinds: ['role', 'alignment'], compound: false },
  });
  const kinds = useWatch({ control: methods.control, name: 'kinds' });
  const compound = useWatch({ control: methods.control, name: 'compound' });

  const conditions = compound ? [0, 1] : [0];

  const handleStatement = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (ability === 'savant') {
      send({ kind: 'ability', role: ability });
      return;
    }
    const data = new FormData(event.currentTarget);
    const statements: GameStatement[] = conditions.map((index) => ({
      kind: kinds[index],
      playerId: String(data.get(`player-${index}`)),
      value: String(data.get(`value-${index}`)),
      not: data.get(`not-${index}`) === 'on',
    }));
    send({ kind: 'gossip', statements });
  };

  const handleKind = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    const index = Number(event.currentTarget.dataset.index);
    methods.setValue(`kinds.${index}`, event.currentTarget.value as GameStatement['kind']);
  };

  const handleCompound = (event: ChangeEvent<HTMLInputElement>) => {
    methods.setValue('compound', event.currentTarget.checked);
  };

  return (
    <Form methods={methods} onSubmit={handleStatement}>
      {ability === 'gossip' && (
        <>
          {conditions.map((index) => {
            const kind = kinds[index];
            return (
              <fieldset key={index} className="my-4 grid min-w-0 gap-3">
                <legend>{compound ? `Условие ${index + 1}` : 'Условие сплетни'}</legend>
                <label className="grid min-w-0 gap-2">
                  Игрок
                  <PlayerSelect view={view} name={`player-${index}`} disabled={disabled} />
                </label>
                <label className="grid min-w-0 gap-2">
                  Проверяемый признак
                  <Select value={kind} data-index={index} onChange={handleKind} disabled={disabled}>
                    <option value="role">Настоящая роль</option>
                    <option value="alignment">Сторона</option>
                    <option value="alive">Фактически жив</option>
                    <option value="executed">Казнён сегодня</option>
                  </Select>
                </label>
                <label className="grid min-w-0 gap-2">
                  Значение
                  <Select name={`value-${index}`} key={kind} disabled={disabled}>
                    {kind === 'role' ? (
                      playableRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.nameRu}
                        </option>
                      ))
                    ) : kind === 'alignment' ? (
                      <>
                        <option value="good">Добро</option>
                        <option value="evil">Зло</option>
                      </>
                    ) : (
                      <>
                        <option value="true">Да</option>
                        <option value="false">Нет</option>
                      </>
                    )}
                  </Select>
                </label>
                <label className="flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5">
                  <Input name={`not-${index}`} type="checkbox" disabled={disabled} />
                  Отрицать условие
                </label>
              </fieldset>
            );
          })}
          <label className="my-4 flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5">
            <Input
              type="checkbox"
              checked={compound}
              onChange={handleCompound}
              disabled={disabled}
            />
            Добавить второе условие через «и»
          </label>
        </>
      )}
      <Button disabled={disabled || !!view.winner}>
        {ability === 'savant' ? 'Получить утверждения' : 'Объявить сплетню'}
      </Button>
    </Form>
  );
};
