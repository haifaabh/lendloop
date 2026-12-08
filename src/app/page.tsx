import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { ConvexAuthStatus } from "@/components/convex-auth-status";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4">
      <h1 className="text-3xl font-semibold">LendLoop</h1>
      <Show when="signed-out">
        <div className="flex gap-4">
          <SignInButton />
          <SignUpButton />
        </div>
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
      <ConvexAuthStatus />
    </main>
  );
}
