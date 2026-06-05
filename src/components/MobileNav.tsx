import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, FileText, BookMarked, Crown, Shield, Handshake, GraduationCap, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";

export function MobileNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="sm:hidden rounded-full"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-72">
        <SheetHeader>
          <SheetTitle className="font-display">Menu</SheetTitle>
        </SheetHeader>
        <nav className="mt-6 flex flex-col gap-1">
          <Link
            to="/papers"
            onClick={close}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <FileText className="h-4 w-4" /> Question Papers
          </Link>
          <Link
            to="/library"
            onClick={close}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <BookMarked className="h-4 w-4" /> My Library
          </Link>
          <Link
            to="/selftest"
            onClick={close}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <PenLine className="h-4 w-4" /> Self-tests
          </Link>
          <Link
            to="/classes"
            onClick={close}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <GraduationCap className="h-4 w-4" /> Classes
          </Link>
          <Link
            to="/partners"
            onClick={close}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
          >
            <Handshake className="h-4 w-4" /> Partners
          </Link>
          <Link
            to="/upgrade"
            onClick={close}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium bg-primary/10 text-primary hover:bg-primary/20"
          >
            <Crown className="h-4 w-4" /> Upgrade to Premium
          </Link>
          {isAdmin && (
            <Link
              to="/admin"
              onClick={close}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted"
            >
              <Shield className="h-4 w-4" /> Admin
            </Link>
          )}
          {!user && (
            <Link
              to="/login"
              onClick={close}
              className="mt-3 flex items-center justify-center rounded-xl bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground"
            >
              Sign in
            </Link>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}