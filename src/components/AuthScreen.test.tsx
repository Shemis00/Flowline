import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthCopy } from "../lib/errors";
import { AuthScreen } from "./AuthScreen";

function renderScreen(overrides: Partial<Parameters<typeof AuthScreen>[0]> = {}) {
  const props = {
    onSignIn: vi.fn(async () => undefined),
    onCreateAccount: vi.fn(async () => undefined),
    onGoogle: vi.fn(async () => undefined),
    ...overrides,
  };
  render(<AuthScreen {...props} />);
  return props;
}

describe("AuthScreen", () => {
  it("offers Google and both account modes, and keeps the theme toggle", async () => {
    const user = userEvent.setup();
    const props = renderScreen();

    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Create account" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Light mode" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    await user.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(props.onGoogle).toHaveBeenCalledOnce();
  });

  it("requires a name, a real email, and a 6 character password when creating an account", async () => {
    const user = userEvent.setup();
    const props = renderScreen();

    await user.click(screen.getByRole("tab", { name: "Create account" }));
    const form = screen.getByRole("form", { name: "Create account" });
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByRole("alert")).toHaveTextContent(AuthCopy.name);
    expect(props.onCreateAccount).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
    await user.click(form.querySelector("button") as HTMLButtonElement);
    expect(screen.getByRole("alert")).toHaveTextContent(AuthCopy.email);

    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.click(form.querySelector("button") as HTMLButtonElement);
    expect(screen.getByRole("alert")).toHaveTextContent(AuthCopy.email);

    await user.clear(screen.getByLabelText("Email"));
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(form.querySelector("button") as HTMLButtonElement);
    expect(screen.getByRole("alert")).toHaveTextContent(AuthCopy.password);
    expect(props.onCreateAccount).not.toHaveBeenCalled();
  });

  it("shows a real message for a rejected sign-in and hides the Firebase text", async () => {
    const user = userEvent.setup();
    renderScreen({
      onSignIn: vi.fn(async () => {
        throw { code: "auth/invalid-credential", message: "Firebase: Error (auth/invalid-credential)." };
      }),
    });

    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "secret");
    await user.click(screen.getByRole("form", { name: "Sign in" }).querySelector("button") as HTMLButtonElement);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(AuthCopy.credentials);
    expect(alert).not.toHaveTextContent("Firebase");
  });
});
