import { Form } from '@shared/ui';
import { useForm, useWatch } from 'react-hook-form';
import { useRoleCatalog } from '@entities/role';
import type { GameStatement, GameView } from '@shared/api';
import { Button, Input, Select, Textarea } from '@shared/ui';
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
  ability?: 'artist' | 'savant' | 'gossip';
  view: GameView;
}) => {
  const { playableRoles } = useRoleCatalog();

  const methods = useForm<{ kind: GameStatement['kind'] }>({
    shouldUseNativeValidation: true,
    defaultValues: { kind: 'role' },
  });
  const kind = useWatch({ control: methods.control, name: 'kind' });

  const setKind = (value: GameStatement['kind']) => methods.setValue('kind', value);

  const handleVoiceClaim = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const statement: GameStatement = {
      kind,
      playerId: String(data.get('player')),
      value: String(data.get('value')),
      not: data.get('not') === 'on',
    };
    const text = String(data.get('text') ?? '');
    send(
      !ability
        ? { kind: 'voice_claim', text, statements: [statement] }
        : ability === 'gossip'
          ? { kind: 'gossip', text: text || 'Формализованная сплетня', statements: [statement] }
          : {
              kind: 'ability',
              role: ability,
              text,
              statements: ability === 'artist' ? [statement] : [],
            },
    );
  };

  const handleKind = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setKind(event.target.value as GameStatement['kind']);
  };

  const handleRuleQuery = () => {
    return send({ kind: 'rule_query' });
  };

  const form = (
    <Form methods={methods} onSubmit={handleVoiceClaim}>
      {ability !== 'savant' && (
        <>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Игрок
            <PlayerSelect view={view} name="player" disabled={disabled} />
          </label>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Проверяемый признак
            <Select name="kind" value={kind} onChange={handleKind} disabled={disabled}>
              <option value="role">Настоящая роль</option>
              <option value="alignment">Сторона</option>
              <option value="alive">Фактически жив</option>
              <option value="executed">Казнён сегодня</option>
            </Select>
          </label>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Значение
            <Select name="value" key={kind} disabled={disabled}>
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
          <label
            className={[
              'my-4 grid min-w-0 gap-2',
              'flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <Input name="not" type="checkbox" disabled={disabled} />
            Неверно, что это утверждение истинно
          </label>
        </>
      )}
      {!ability && (
        <label className={'my-4 grid min-w-0 gap-2'}>
          Заявление или пояснение
          <Textarea name="text" maxLength={2000} required disabled={disabled} />
        </label>
      )}
      <Button disabled={disabled || (!!view.winner && !!ability)}>
        {ability === 'savant'
          ? 'Получить утверждения'
          : ability === 'artist'
            ? 'Узнать ответ'
            : ability === 'gossip'
              ? 'Объявить сплетню'
              : 'Сохранить заявление'}
      </Button>
    </Form>
  );

  if (ability) return form;

  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-link">
        Записать голосовое заявление
      </summary>
      {form}
      <Button disabled={disabled} onClick={handleRuleQuery}>
        Показать общую трактовку без проверки секретов
      </Button>
    </details>
  );
};
