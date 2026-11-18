import type { ComponentProps } from "react";

export function Text(props: ComponentProps<"p">) {
  return <p {...props} />;
}
