import { alignmentName,roleDescription,roleName } from "@/entities/role";
import type { GameSelf } from "@/shared/api";
import { Heading4,Text } from "@/shared/ui";
import { InformationList } from "./information-list";

export function PrivateCharacter({ self, name }: {
  self: GameSelf;
  name: (id?: string | undefined) => string;
}) {
  return (<details className="private-card"><summary>Ваш персонаж и личная информация</summary><Heading4>{roleName(self.role)} · {alignmentName(self.alignment)}</Heading4><Text>{roleDescription(self.role)}</Text>{self.choice && <Text>Последний отправленный выбор: {roleName(self.choice.role)}; {self.choice.targets?.map(name).join(", ") || "без целей"}.</Text>}
      <InformationList information={self.information ?? []} name={name} />
    </details>);
}
