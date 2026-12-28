import { ForkFigure } from "../ForkFigure";
import { Section } from "../ui";

export function Skipped() {
  return (
    <>
      <Section id="fork" title="The fork rule" aside={<ForkFigure />}>
        <p>
          A leader can miss its slots. Or the next leader can build past its blocks and leave them behind. Either way, those slots aren’t on the chain, and one
          leader could end up with the whole batch.
        </p>
        <p>So at settlement the program counts how many of the two leader turns still have a slot in the batch:</p>
        <ul className="list-disc space-y-2 pl-5 marker:text-text">
          <li>
            <strong>Both leaders:</strong> the batch settles, even if a slot is missing.
          </li>
          <li>
            <strong>One or none:</strong> the batch rolls over. Nobody loses a bond.
          </li>
        </ul>
        <p>Try it: press a slot to take it off the chain.</p>
      </Section>

      <Section id="roll" title="Rolling over">
        <p>
          The program checks which slots made it from Solana’s own record of recent blocks, so nobody has to report them. A rolled batch fills nothing.
        </p>
        <p>
          Sealed orders in it aren’t lost: you can <strong>carry</strong> each one into a later batch, still sealed, and open it there.
        </p>
      </Section>

      <Section id="nobody" title="If nobody settles">
        <p>
          Settling is open to anyone. If nobody settles a batch within 150 slots of it closing, it expires and <strong>everything in it goes back</strong>,
          bonds included. Nobody did anything wrong, so nobody pays.
        </p>
      </Section>
    </>
  );
}
