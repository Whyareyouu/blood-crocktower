import { Form } from '@shared/ui';
import { useForm, useWatch } from 'react-hook-form';
import { useRoleCatalog } from '@entities/role';
import type { GameStatement, GameView } from '@shared/api';
import { Button, Input, Select, Text, Textarea } from '@shared/ui';
import type { ChangeEvent, SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { PlayerSelect } from '../player-select';

export const StatementForm = ({
  send,
  disabled,
  day,
  view,
}: {
  send: Send;
  disabled: boolean;
  day: boolean;
  view: GameView;
}) => {
  const { playableRoles } = useRoleCatalog();

  const role = view.self?.role;
  const initialPurpose =
    day && (role === 'artist' || role === 'savant' || role === 'gossip') ? role : 'voice_claim';
  const methods = useForm<{ kind: GameStatement['kind']; purpose: string }>({
    shouldUseNativeValidation: true,
    defaultValues: { kind: 'role', purpose: initialPurpose },
  });
  const kind = useWatch({ control: methods.control, name: 'kind' });
  const purpose = useWatch({ control: methods.control, name: 'purpose' });

  const setKind = (value: GameStatement['kind']) => methods.setValue('kind', value);

  const setPurpose = (value: string) => methods.setValue('purpose', value);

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
      purpose === 'voice_claim'
        ? { kind: 'voice_claim', text, statements: [statement] }
        : purpose === 'gossip'
          ? { kind: 'gossip', text: text || 'Формализованная сплетня', statements: [statement] }
          : {
              kind: 'ability',
              role: purpose,
              text,
              statements: purpose === 'artist' ? [statement] : [],
            },
    );
  };

  const handlePurpose = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setPurpose(event.target.value);
  };

  const handleKind = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setKind(event.target.value as GameStatement['kind']);
  };

  const handleRuleQuery = () => {
    return send({ kind: 'rule_query' });
  };

  return (
    <details open={initialPurpose !== 'voice_claim' || undefined}>
      <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
        Зафиксировать голосовое заявление или задать проверяемый вопрос
      </summary>
      <Text>
        Свободный текст поясняет формулировку. Истинность вычисляется только по полям конструктора и
        выдаётся адресно, если это предусмотрено способностью. Неизвестный вопрос Художника или
        сплетня без проверяемого утверждения сохраняют партию на паузе.
      </Text>
      <Form methods={methods} onSubmit={handleVoiceClaim}>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Назначение
          <Select name="purpose" value={purpose} onChange={handlePurpose} disabled={disabled}>
            <option value="voice_claim">Моё заявление из внешнего голоса</option>
            {day && (
              <>
                <option value="artist">Вопрос Художника</option>
                <option value="savant">Запрос двух утверждений Учёного</option>
                <option value="gossip">Публичная сплетня</option>
              </>
            )}
          </Select>
        </label>
        {purpose !== 'savant' && (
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
        <label className={'my-4 grid min-w-0 gap-2'}>
          Заявление или пояснение
          <Textarea
            name="text"
            maxLength={2000}
            required={purpose === 'voice_claim'}
            disabled={disabled}
          />
        </label>
        <Button disabled={disabled || (!!view.winner && purpose !== 'voice_claim')}>
          Сохранить формулировку
        </Button>
      </Form>
      <Button disabled={disabled} onClick={handleRuleQuery}>
        Показать общую трактовку без проверки секретов
      </Button>
    </details>
  );
};
