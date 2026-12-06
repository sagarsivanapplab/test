import type { Meta, StoryObj } from "@storybook/nextjs";
import { Icon } from "./Icon";

const meta: Meta<typeof Icon> = {
  title: "UI/Icon",
  component: Icon,
  args: { name: "home" },
};
export default meta;

type Story = StoryObj<typeof Icon>;

/** Decorative: takes the text colour and size around it. */
export const Default: Story = {
  render: (args) => (
    <p>
      <Icon {...args} /> Home
    </p>
  ),
};

/** Follows hover and keyboard focus like text, because it is filled with the current colour. */
export const HoverAndFocus: Story = {
  render: (args) => (
    <a href="#example" className="group inline-flex items-center gap-2 focus-ring">
      <Icon {...args} className="group-hover:text-brand group-focus-visible:text-brand" />
      Home
    </a>
  ),
};

/** Meaningful on its own (no visible text): gets role="img" and an accessible name. */
export const Labelled: Story = {
  args: { name: "search", label: "Search" },
};

/** Directional icon mirrored in RTL. */
export const RTL: Story = {
  args: { name: "chevron-right", flip: true },
  globals: { direction: "rtl" },
  render: (args) => (
    <p>
      التالي <Icon {...args} />
    </p>
  ),
};
