import { Show } from "@clerk/nextjs";
import { PublicTools } from "@/components/tools/public-tools";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";

export default function Home() {
  return (
    <main className="min-h-dvh lg:flex">
      <section className="flex flex-col gap-6 px-6 py-8 sm:px-12 sm:py-12 lg:flex-1 lg:py-14">
        <Logo />
        <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl lg:mt-auto lg:text-7xl">
          Borrow what you need. Lend what you don&apos;t.
        </h1>
        <p className="max-w-md text-lg text-muted">
          Your neighbors&apos; tools, on a shared shelf. Browse what is there,
          then sign in to ask for it.
        </p>
        <p className="font-mono text-sm text-muted">
          1 Browse · 2 Ask for dates · 3 Pick up and return
        </p>
        <div>
          <Show when="signed-out">
            <ButtonLink href="/sign-in">Sign in to lend or borrow</ButtonLink>
          </Show>
          <Show when="signed-in">
            <ButtonLink href="/tools">Go to my account</ButtonLink>
          </Show>
        </div>
      </section>

      <section className="flex flex-col gap-3.5 bg-sand px-6 py-8 sm:px-12 sm:py-10 lg:w-[560px] lg:flex-none lg:p-10">
        <p className="font-mono text-sm text-muted">
          On the shelf now · photo, name and category only
        </p>
        <PublicTools />
      </section>
    </main>
  );
}
