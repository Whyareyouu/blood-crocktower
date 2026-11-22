import { useRoleCatalog } from '@entities/role';
import type { GameGrimoire } from '@shared/api';
import { Text } from '@shared/ui';

export const PrivateReminders = ({
  grimoire,
  name,
}: {
  grimoire: GameGrimoire;
  name: (id?: string) => string;
}) => {
  const { roleName } = useRoleCatalog();

  const bmr = grimoire.bmr,
    snv = grimoire.snv,
    extra = grimoire.extra;
  const effects: Record<string, string> = {
    drunk: 'опьянение',
    poison: 'отравление',
    protected: 'защита',
    safe: 'защита от казни',
    night_safe: 'защита от ночной смерти',
    execution_safe: 'защита от смерти при казни',
    exorcised: 'пропуск действия Демона',
    immortal: 'не может умереть',
  };
  return (
    <details>
      <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
        Закрытые метки и ожидающие последствия
      </summary>
      {grimoire.expansionNotes?.map((note) => (
        <Text key={note}>{note}</Text>
      ))}
      {bmr?.effects?.map((effect, index) => (
        <Text key={index}>
          {name(effect.target)}: {effects[effect.kind] ?? effect.kind} от{' '}
          {roleName(effect.sourceRole)} ({name(effect.source)}), до заката {effect.untilDusk}.
        </Text>
      ))}
      {Object.entries(bmr?.grandchildren ?? {}).map(([source, target]) => (
        <Text key={source}>
          Внук {name(source)}: {name(target)}.
        </Text>
      ))}
      {Object.entries(bmr?.moonchildPending ?? {})
        .filter(([, pending]) => pending)
        .map(([id]) => (
          <Text key={id}>Ожидается публичный выбор Лунного дитя: {name(id)}.</Text>
        ))}
      {bmr?.mastermindId && (
        <Text>
          Дополнительный день Кукловода: {bmr.mastermindDay}; источник {name(bmr.mastermindId)}.
        </Text>
      )}
      {Object.entries(snv?.abilities ?? {}).map(([id, role]) => (
        <Text key={id}>
          Дополнительная способность {name(id)}: {roleName(role)}.
        </Text>
      ))}
      {Object.entries(snv?.reactions ?? {}).map(([id, role]) => (
        <Text key={id}>
          Ожидается последствие {roleName(role)}: {name(id)}. Используйте форму немедленной реакции.
        </Text>
      ))}
      {Object.entries(snv?.madness ?? {}).map(([id, selection]) => (
        <Text key={id}>
          Помешательство {name(selection.target)}: {roleName(selection.role)}; источник {name(id)},
          день {selection.day}.
        </Text>
      ))}
      {Object.entries(snv?.curses ?? {}).map(([id, selection]) => (
        <Text key={id}>
          Проклятие {name(id)}: цель {name(selection.target)}, день {selection.day}.
        </Text>
      ))}
      {Object.entries(snv?.twins ?? {}).map(([source, target]) => (
        <Text key={source}>
          Близнецы: {name(source)} и {name(target)}.
        </Text>
      ))}
      {snv?.arbitraryNight ? (
        <Text>
          Ночь {snv.arbitraryNight}: после создания Демона требуется разрешить произвольные смерти.
        </Text>
      ) : null}
      {extra?.sober && (
        <Text>Бариста: {name(extra.sober)} трезв и получает правдивую информацию.</Text>
      )}
      {extra?.double && <Text>Бариста: {name(extra.double)} действует дважды.</Text>}
      {extra?.bone && <Text>Собиратель костей вернул способность {name(extra.bone)}.</Text>}
      {extra?.fabledState?.fibbinTarget && (
        <Text>
          Выдумщик: следующая информация {name(extra.fabledState.fibbinTarget)} будет заменена (
          {extra.fabledState.fibbinKind}).
        </Text>
      )}
      {extra?.revolutionary?.length ? (
        <Text>
          Революционер: защищённая пара {extra.revolutionary.map(name).join(' и ')}; ложная
          регистрация {extra.used?.revolutionary ? 'уже использована' : 'ещё доступна'}.
        </Text>
      ) : null}
      {extra?.duchess?.length ? (
        <Text>Посетители Герцогини: {extra.duchess.map(name).join(', ')}.</Text>
      ) : null}
      {extra?.fiddler?.length ? (
        <Text>Скрипач: финальный выбор между {extra.fiddler.map(name).join(' и ')}.</Text>
      ) : null}
      {!bmr && !snv && !extra && <Text>Дополнительных меток пока нет.</Text>}
    </details>
  );
};
