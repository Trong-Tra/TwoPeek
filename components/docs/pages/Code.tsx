import { Code as Block } from "../Copy";
import { BATCH_CODE, CLEAR_CODE, RUN_CODE } from "../snippets";
import { Section } from "../ui";

export function InCode() {
  return (
    <>
      <Section id="rules" title="Batch rules" aside={<Block name="Where a batch sits" code={BATCH_CODE} />}>
        <p>The batch rules and the clearing price are plain TypeScript with no dependencies. These pages, the landing page and the app all run on them.</p>
        <p>Slots are whole numbers (bigint). Give a schedule and a batch id, and you get the batch’s slots; give which slots made it, and you get whether it settles.</p>
      </Section>

      <Section id="clear" title="Clearing" aside={<Block name="Clear a batch" code={CLEAR_CODE} />}>
        <p>Sizes and prices are whole numbers too, so nothing is lost to rounding. Sizes here are hundredths of a SOL and prices are cents.</p>
      </Section>

      <Section id="run" title="Run it locally" aside={<Block name="Run it locally" code={RUN_CODE} />}>
        <p>To run the site yourself you need Node 20 or newer.</p>
      </Section>
    </>
  );
}
