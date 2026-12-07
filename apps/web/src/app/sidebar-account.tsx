import type { AuthPayload } from '@open-academy/engine/api';
import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronsUpDown, CircleUserRound, LogIn, LogOut, Settings } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { toast } from 'sonner';
import { apiFetch } from '../api/authenticated-fetch.js';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '../components/ui/sidebar.js';
import { Skeleton } from '../components/ui/skeleton.js';
import { setAppShellHint } from '../lib/app-shell-hint.js';

const menuItem =
  'flex min-h-8 cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-highlighted:bg-muted data-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0';

export function SidebarAccount({
  auth,
  closeMobile,
}: {
  auth: AuthPayload | undefined;
  closeMobile: () => void;
}) {
  const logout = useMutation({
    mutationFn: async () => {
      const response = await apiFetch('/api/auth/logout', { method: 'POST' }, 'account');
      if (!response.ok) throw new Error('Could not sign out. Try again.');
    },
    onSuccess: () => {
      setAppShellHint(false);
      window.location.replace('/login');
    },
    onError: () => toast.error('Could not sign out. Try again.'),
  });
  const displayName = auth?.account?.displayName.trim();
  const email = auth?.account?.email;
  const name = displayName || email || (auth?.demo ? 'Guest' : 'Account');
  const initials = displayName
    ?.split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toLocaleUpperCase();
  const guestCanSignIn = Boolean(auth?.demo && auth.googleSignIn && !auth.authenticated);

  return (
    <SidebarMenu>
      <SidebarMenuItem className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
        {guestCanSignIn && (
          <SidebarMenuButton asChild tooltip="Sign in">
            <Link to="/login" onClick={closeMobile}>
              <LogIn aria-hidden="true" />
              <span>Sign in</span>
            </Link>
          </SidebarMenuButton>
        )}
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild>
            <SidebarMenuButton
              type="button"
              aria-label={auth?.authenticated ? `Account menu for ${name}` : 'Account menu'}
              disabled={!auth || logout.isPending}
              tooltip={name}
              className={guestCanSignIn ? 'w-8 shrink-0 justify-center px-0' : undefined}
            >
              {initials ? (
                <span
                  aria-hidden="true"
                  className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[0.6rem] font-semibold text-primary"
                >
                  {initials}
                </span>
              ) : (
                <CircleUserRound aria-hidden="true" />
              )}
              {!guestCanSignIn && (
                <>
                  {auth ? (
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                  ) : (
                    <Skeleton className="h-3 w-16 group-data-[collapsible=icon]:hidden" />
                  )}
                  <ChevronsUpDown
                    aria-hidden="true"
                    className="ml-auto size-3! text-muted-foreground group-data-[collapsible=icon]:hidden"
                  />
                </>
              )}
            </SidebarMenuButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content
            side="top"
            align="start"
            sideOffset={8}
            collisionPadding={8}
            className="z-[60] w-56 max-w-[calc(100vw-1rem)] rounded-lg border bg-card p-1 text-card-foreground shadow-lg"
          >
            {email && (
              <>
                <DropdownMenu.Label className="break-all px-2 py-2 text-xs text-muted-foreground">
                  {email}
                </DropdownMenu.Label>
                <DropdownMenu.Separator className="my-1 border-t" />
              </>
            )}
            <DropdownMenu.Item asChild className={menuItem}>
              <Link to="/settings" onClick={closeMobile}>
                <Settings aria-hidden="true" /> Settings
              </Link>
            </DropdownMenu.Item>
            {auth?.authenticated && (
              <DropdownMenu.Item
                className={menuItem}
                disabled={logout.isPending}
                onSelect={() => logout.mutate()}
              >
                <LogOut aria-hidden="true" /> Sign out
              </DropdownMenu.Item>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
