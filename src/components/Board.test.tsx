import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LocalStore } from "../store/local";
import { Board } from "./Board";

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
