import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Walkthrough } from "./Walkthrough";

describe("Walkthrough", () => {
  it("keeps the local tour on the original board steps", async () => {
    const user = userEvent.setup();
    render(<Walkthrough open onClose={() => undefined} onViewChange={() => undefined} />);

    expect(screen.getByRole("heading", { name: "Welcome to Flowline" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Switch boards" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Join with an invite" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Share an invite" })).not.toBeInTheDocument();
  });

  it("covers board switching and invites when someone is signed in", async () => {
    const user = userEvent.setup();
    const onSwitcherOpen = vi.fn();
    const onPeopleOpen = vi.fn();
    render(
      <Walkthrough
        open
        signedIn
        onClose={() => undefined}
        onViewChange={() => undefined}
        onSwitcherOpen={onSwitcherOpen}
        onPeopleOpen={onPeopleOpen}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("heading", { name: "Switch boards" })).toBeInTheDocument();
    expect(onSwitcherOpen).toHaveBeenCalledWith(true);

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "Join with an invite" })).toBeInTheDocument();
    expect(screen.getByText(/Paste an invite code or link/)).toBeInTheDocument();

    for (let i = 0; i < 5; i++) {
      await user.click(screen.getByRole("button", { name: "Next" }));
    }
    expect(screen.getByRole("heading", { name: "People on this board" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "Share an invite" })).toBeInTheDocument();
    expect(onPeopleOpen).toHaveBeenCalledWith(true);
    expect(screen.getByText(/Copy it and send it to a teammate/)).toBeInTheDocument();
  });
});
