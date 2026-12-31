import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { BarChart } from "../components/AnalyticsView";

const gbp = (n: number) => `£${n.toFixed(2)}`;
const week = [
  { label: "Mon", value: 14.74 },
  { label: "Tue", value: 20.11 },
  { label: "Wed", value: 15.29 },
  { label: "Thu", value: -4.25 },
  { label: "Fri", value: null },
];

describe("BarChart", () => {
  it("shows no numbers unless asked (the existing charts are unchanged)", () => {
    const html = renderToString(<BarChart bars={week} />);
    expect(html).not.toContain("£14.74");
    expect(html).not.toContain("accent");
  });

  it("writes each bar's number when showValues is on, including losses", () => {
    const html = renderToString(<BarChart bars={week} showValues format={gbp} />);
    expect(html).toContain("£14.74");
    expect(html).toContain("£20.11");
    expect(html).toContain("£-4.25");
  });

  it("a day with no value gets no bar and no number", () => {
    const html = renderToString(<BarChart bars={week} showValues format={gbp} />);
    expect(html.match(/<rect/g)).toHaveLength(4); // 5 slots, one empty
  });

  it("outlines only the highlighted bar", () => {
    const html = renderToString(<BarChart bars={week} showValues format={gbp} highlight={1} />);
    expect(html.match(/stroke="var\(--accent\)"/g)).toHaveLength(1);
  });

  it("skips a number that would not fit in a crowded chart", () => {
    const twelve = Array.from({ length: 12 }, (_, i) => ({ label: String(i + 1), value: 16.4 }));
    const html = renderToString(<BarChart bars={twelve} showValues format={(n) => `+${n}%`} />);
    expect(html).not.toContain("+16.4%"); // 6 characters do not fit in a slot this narrow
    expect(html.match(/<rect/g)).toHaveLength(12); // the bars are all still drawn
  });

  it("uses the label for screen readers", () => {
    expect(renderToString(<BarChart bars={week} label="Average profit by weekday" />)).toContain(
      'aria-label="Average profit by weekday"',
    );
  });
});

describe("BarChart, fancy look", () => {
  it("shows gridline amounts, the average line and a gold best bar", () => {
    const html = renderToString(<BarChart bars={week} fancy />);
    expect(html).toContain("£10");
    expect(html).toContain("average day");
    expect(html).toContain("url(#bar-gold)");
    expect(html).not.toContain("NaN");
  });

  it("says month when the bars are months", () => {
    expect(renderToString(<BarChart bars={week} fancy unit="month" />)).toContain("average month");
  });

  it("copes with a chart of all zeros", () => {
    const html = renderToString(<BarChart bars={[{ label: "Mon", value: 0 }]} fancy />);
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("url(#bar-gold)");
  });
});

describe("BarChart, fancy look with numbers (weekday chart)", () => {
  const days = [{ label: "Mon", value: 54.13 }, { label: "Wed", value: 55.11 }, { label: "Fri", value: -27.48 }];

  it("stars the best bar's own number in gold, with no average line or blue outline", () => {
    const html = renderToString(<BarChart bars={days} fancy showValues format={gbp} highlight={1} unit="weekday" />);
    expect(html).toContain("★ £55.11");
    expect(html).toContain("url(#bar-gold)");
    expect(html).toContain("best weekday");
    expect(html).not.toContain("average");
    expect(html).not.toContain("var(--accent)");
  });
});
