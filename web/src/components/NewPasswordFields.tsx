import type { FieldErrors, UseFormRegisterReturn } from 'react-hook-form';

import { passwordRules } from '../lib/password';
import { PasswordRules } from './PasswordRules';
import { TextField } from './TextField';

type Props = {
  password: string;
  previous?: string;
  passwordField: UseFormRegisterReturn;
  confirmField: UseFormRegisterReturn;
  errors: FieldErrors<{ password: string; confirm: string }>;
};

export function NewPasswordFields({
  password,
  previous,
  passwordField,
  confirmField,
  errors,
}: Props) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <TextField
          label="Senha nova"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...passwordField}
        />
        <PasswordRules rules={passwordRules(password, previous)} />
      </div>
      <TextField
        label="Repita a senha nova"
        type="password"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...confirmField}
      />
    </>
  );
}
