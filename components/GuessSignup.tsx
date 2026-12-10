import SignupForm from "@/components/SignupForm";

// The guessing game: shown above the footer on every page. The answer to each month's
// Instagram guess goes to this list only, never in public.
export default function GuessSignup() {
  return (
    <section aria-labelledby="guess-heading" className="mt-28 bg-ink text-paper">
      <div className="mx-auto grid max-w-content items-center gap-8 px-5 py-14 md:grid-cols-2 md:px-10">
        <div>
          <div className="mb-3 text-xs uppercase tracking-widest2 text-paper/50">The monthly guess</div>
          <h2 id="guess-heading" className="font-serif text-3xl leading-tight md:text-4xl">What are you looking at?</h2>
          <p className="mt-3 max-w-md text-paper/65">
            No work in this series is labelled, and the answer is never posted in public. Join the list to get the answer
            to this month&rsquo;s guess, plus first look at new works and prints.
          </p>
        </div>
        <SignupForm list="guess" dark />
      </div>
    </section>
  );
}
