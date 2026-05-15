import { Link, useNavigate } from "@tanstack/react-router";
import { LogIn, LogOut, BookMarked, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function AuthButton() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) return <div className="h-9 w-20 animate-pulse rounded-full bg-muted" />;

  if (!user) {
    return (
      <Button asChild variant="default" size="sm" className="rounded-full">
        <Link to="/login">
          <LogIn className="mr-1.5 h-4 w-4" /> Sign in
        </Link>
      </Button>
    );
  }

  const initial = (user.email ?? "?")[0].toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="rounded-full gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
            {initial}
          </span>
          <span className="hidden sm:inline text-xs text-muted-foreground max-w-[140px] truncate">
            {user.email}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate">
          <UserIcon className="inline mr-1.5 h-3.5 w-3.5" /> {user.email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/library">
            <BookMarked className="mr-2 h-4 w-4" /> My Library
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await supabase.auth.signOut();
            toast.success("Signed out");
            navigate({ to: "/" });
          }}
        >
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
