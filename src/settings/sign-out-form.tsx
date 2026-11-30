// Log out on the Settings screen: auth's logout action behind theme-notion's button, so it matches the buttons beside it
// (auth's LogoutButton draws @softure-ai/ui's button, another look than the theme's). Works without JavaScript.
import { logoutAction } from "@softure-ai/auth/next";
import { Button } from "@softure-ai/theme-notion";

export interface SignOutFormProps {
  readonly label: string;
  readonly className?: string;
}

export function SignOutForm({ label, className }: SignOutFormProps) {
  return (
    <form action={logoutAction}>
      <Button type="submit" variant="outline" size="touch" className={className}>
        {label}
      </Button>
    </form>
  );
}
