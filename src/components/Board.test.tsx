import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocalStore } from "../store/local";
import { Board, type BoardAccount } from "./Board";

function signedInAccount(): BoardAccount {
  return {
    uid: "user-1",
    name: "Ada",
    boards: [
      { id: "general", title: "General", role: "member" },
      { id: "mine", title: "Ada's Board", role: "owner" },
    ],
    currentBoardId: "general",
    onSignOut: vi.fn(),
    onSelectBoard: vi.fn(),
    onCreateBoard: vi.fn(async () => undefined),
    onJoinBoard: vi.fn(async () => undefined),
    onRemoveMember: vi.fn(async () => undefined),
    onLeaveBoard: vi.fn(async () => undefined),
    onDeleteBoard: vi.fn(async () => undefined),
  };
}

describe("Board without an account", () => {
  it("loads the local board and labels it as this browser", async () => {
    localStorage.setItem("kanban-tour-seen", "true");
    render(<Board store={new LocalStore()} badge="This browser" />);

    expect(await screen.findByText("This browser")).toBeInTheDocument();
    expect(screen.getByText("To Do")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign out" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue with Google" })).not.toBeInTheDocument();
  });
});

describe("Board walkthrough when signed in", () => {
  it("opens the board menu and People dialog on the switcher and invite steps", async () => {
    const user = userEvent.setup();
    render(<Board store={new LocalStore()} account={signedInAccount()} />);

    expect(await screen.findByRole("heading", { name: "Welcome to Flowline" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("heading", { name: "Switch boards" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Boards" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ada's Board/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "Join with an invite" })).toBeInTheDocument();
    expect(screen.getByLabelText("Invite code or link")).toBeInTheDocument();

    for (let i = 0; i < 5; i++) {
      await user.click(screen.getByRole("button", { name: "Next" }));
    }
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("heading", { name: "Share an invite" })).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "People" })).toBeInTheDocument();
  });
});
