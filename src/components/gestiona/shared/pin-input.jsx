import { useId } from "react";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../../ui/input-otp";

export default function PinInput({
  label,
  value,
  onChange,
  onComplete,
  autoFocus = false,
  centered = false,
}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <label
        htmlFor={id}
        className={`text-sm font-medium ${centered ? "text-center" : ""}`}
      >
        {label}
      </label>
      <InputOTP
        id={id}
        autoFocus={autoFocus}
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        value={value}
        onChange={onChange}
        onComplete={onComplete}
        pushPasswordManagerStrategy="none"
        containerClassName={centered ? "justify-center" : ""}
      >
        <InputOTPGroup className="gap-1.5 sm:gap-2">
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot
              key={index}
              index={index}
              className="size-11 rounded-lg border first:rounded-lg last:rounded-lg"
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
    </div>
  );
}
