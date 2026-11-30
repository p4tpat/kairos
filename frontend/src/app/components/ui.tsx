import React, { forwardRef } from "react";
import { cn } from "./ui/utils";
import * as RadixDialog from "@radix-ui/react-dialog";
import * as RadixSlider from "@radix-ui/react-slider";
import * as RadixSwitch from "@radix-ui/react-switch";
import { X } from "lucide-react";

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?:
      | "primary"
      | "secondary"
      | "outline"
      | "ghost"
      | "link"
      | "destructive";
    size?: "sm" | "md" | "lg";
  }
>(({ className, variant = "primary", size = "md", ...props }, ref) => {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155DFC] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        {
          "bg-[#155DFC] text-white hover:bg-blue-600 shadow-sm":
            variant === "primary",
          "bg-slate-100 text-slate-900 hover:bg-slate-200 dark:bg-[#0B1220] dark:text-slate-100 dark:hover:bg-[#1E2E4A] border border-slate-200/80 dark:border-[#1E2E4A]":
            variant === "secondary",
          "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-200 dark:hover:bg-[#1E2E4A]":
            variant === "outline",
          "hover:bg-slate-100 text-slate-700 dark:text-slate-300 dark:hover:bg-[#0B1220]":
            variant === "ghost",
          "text-[#155DFC] dark:text-[#38BDF8] underline-offset-4 hover:underline":
            variant === "link",
          "bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-500 shadow-sm":
            variant === "destructive",
          "h-8 px-3 text-xs": size === "sm",
          "h-10 px-4 py-2 text-sm": size === "md",
          "h-11 rounded-lg px-8 text-base": size === "lg",
        },
        className,
      )}
      {...props}
    />
  );
});
Button.displayName = "Button";

export const Input = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  return (
    <input
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155DFC] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1E2E4A] dark:bg-[#0B1220] dark:text-slate-100 dark:placeholder:text-slate-600",
        className,
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Label = forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => {
  return (
    <label
      ref={ref}
      className={cn(
        "text-sm font-medium leading-none text-slate-700 dark:text-slate-300 peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
        className,
      )}
      {...props}
    />
  );
});
Label.displayName = "Label";

// Dialog (Modal) wrapper
export function Dialog({
  children,
  open,
  onOpenChange,
}: {
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <RadixDialog.Root
      {...(open !== undefined ? { open } : {})}
      {...(onOpenChange !== undefined ? { onOpenChange } : {})}
    >
      {children}
    </RadixDialog.Root>
  );
}

export const DialogTrigger = RadixDialog.Trigger;

export function DialogContent({
  children,
  title,
  description,
  className,
}: {
  children: React.ReactNode;
  title: string;
  description?: string | undefined;
  className?: string | undefined;
}) {
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-50 bg-slate-950/70 will-change-[opacity] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-150" />
      <RadixDialog.Content
        style={{ contain: "layout style paint" }}
        className={cn(
          "fixed left-[50%] top-[50%] z-50 grid grid-cols-[minmax(0,1fr)] max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl will-change-[transform,opacity] duration-150 dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-100 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          className,
        )}
      >
        <div className="flex flex-col space-y-1.5 pr-7 text-left min-w-0">
          <RadixDialog.Title className="text-lg font-semibold leading-snug tracking-tight text-slate-900 dark:text-slate-100 break-words">
            {title}
          </RadixDialog.Title>
          {description ? (
            <RadixDialog.Description className="text-sm text-slate-500 dark:text-slate-400">
              {description}
            </RadixDialog.Description>
          ) : (
            <RadixDialog.Description className="sr-only">
              {title}
            </RadixDialog.Description>
          )}
        </div>
        {children}
        <RadixDialog.Close className="absolute right-4 top-4 cursor-pointer rounded-lg p-1.5 opacity-70 transition-opacity hover:bg-slate-100 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-[#155DFC] text-slate-400 hover:text-slate-900 dark:hover:bg-[#0B1220] dark:hover:text-white">
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </RadixDialog.Close>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

// Card
export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm dark:border-[#1E2E4A] dark:bg-[#111A2E] dark:text-slate-100",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col space-y-1.5 p-6", className)}>
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <h3
      className={cn(
        "text-lg font-semibold leading-none tracking-tight text-slate-900 dark:text-slate-100",
        className,
      )}
    >
      {children}
    </h3>
  );
}

export function CardContent({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn("p-6 pt-0", className)}>{children}</div>;
}

// Slider
export const Slider = forwardRef<
  React.ElementRef<typeof RadixSlider.Root>,
  React.ComponentPropsWithoutRef<typeof RadixSlider.Root>
>(({ className, ...props }, ref) => (
  <RadixSlider.Root
    ref={ref}
    className={cn(
      "relative flex w-full touch-none select-none items-center",
      className,
    )}
    {...props}
  >
    <RadixSlider.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-slate-200 dark:bg-[#0B1220]">
      <RadixSlider.Range className="absolute h-full bg-[#155DFC]" />
    </RadixSlider.Track>
    <RadixSlider.Thumb className="block h-5 w-5 rounded-full border-2 border-[#155DFC] bg-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155DFC] dark:border-[#38BDF8] dark:bg-[#111A2E]" />
  </RadixSlider.Root>
));
Slider.displayName = RadixSlider.Root.displayName;

// Switch
export const Switch = forwardRef<
  React.ElementRef<typeof RadixSwitch.Root>,
  React.ComponentPropsWithoutRef<typeof RadixSwitch.Root>
>(({ className, ...props }, ref) => (
  <RadixSwitch.Root
    className={cn(
      "peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#155DFC] data-[state=checked]:bg-[#155DFC] data-[state=unchecked]:bg-slate-300 dark:data-[state=unchecked]:bg-[#0B1220]",
      className,
    )}
    {...props}
    ref={ref}
  >
    <RadixSwitch.Thumb
      className={cn(
        "pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0",
      )}
    />
  </RadixSwitch.Root>
));
Switch.displayName = RadixSwitch.Root.displayName;

// Badge
export function Badge({
  className,
  variant = "primary",
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "primary" | "secondary" | "outline" | "destructive";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
        {
          "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300":
            variant === "primary",
          "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200":
            variant === "secondary",
          "border border-slate-200 text-slate-800 dark:border-slate-700 dark:text-slate-300":
            variant === "outline",
          "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300":
            variant === "destructive",
        },
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export {
  SearchableSelect,
  type SearchableSelectOption,
} from "./ui/searchable-select";
