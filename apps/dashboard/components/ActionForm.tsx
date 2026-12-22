"use client";

import { type ReactNode, startTransition, useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/server/actions";

interface Props {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}

/** Formulario con estado: conserva lo escrito si falla y anuncia el resultado. */
export function ActionForm({ action, children, className, resetOnSuccess }: Props) {
  const [state, dispatch, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={ref}
      action={dispatch}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => dispatch(data));
      }}
      className={className}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      <p role="alert" className="basis-full text-sm text-danger empty:hidden">{state.error}</p>
      <p role="status" className="basis-full text-sm text-success empty:hidden">{state.ok}</p>
    </form>
  );
}
