import catalog from "../../../docs/rules/catalog.json";

// Используем общий проверяемый каталог, чтобы названия и способности не расходились.
export const troubleBrewingRoles = catalog.roles.filter((role) => role.edition === "tb" && role.team !== "traveller");
export const roleName = (id?: string) => troubleBrewingRoles.find((role) => role.id === id)?.nameRu ?? ({ minioninfo: "Знакомство Приспешников", demoninfo: "Знакомство Демона", role_change: "Изменение персонажа" }[id ?? ""] ?? id ?? "—");
export const roleDescription = (id?: string) => troubleBrewingRoles.find((role) => role.id === id)?.abilityRu ?? "";
export const alignmentName = (alignment: string) => alignment === "good" ? "Добро" : alignment === "evil" ? "Зло" : "Не назначена";
