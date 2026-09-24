import { useState } from "react"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import logo from "../../assets/midnight.png"

import { Field } from "../ui/field"
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from "../ui/input-otp"
import { Button } from "../ui/button"
import { unlockWithPin } from "./libs/idb"

const Login = ({setAuthed, setDKey}) => {
    const [pin, setPin] = useState("")
    const [error, setError] = useState("")

    const handleSubmit = async (event) => {
        event.preventDefault()

        try {
            const key = await unlockWithPin(pin)

            if (key) {
                setDKey(key)
                setAuthed(true);
                setError("")
                return
            }

            setError('PIN incorrecto')
        } catch (err) {
            console.error(err)
            setError('No se pudo validar el PIN.')
        }
    }

    return (
        <div className="center">
            <img src={logo} className="loginLogo" />

            <form onSubmit={handleSubmit} className="flex flex-col items-center gap-4">
                <Field className="w-fit">
                    <div className="gradientflow-demo">
                        <span className="gradientflow-text" style={{marginLeft: "-10px", marginBottom: "-5px"}}>
                            [ PIN ]
                        </span>
                    </div>
                    <InputOTP
                        id="digits-only"
                        maxLength={6}
                        pattern={REGEXP_ONLY_DIGITS}
                        value={pin}
                        onChange={setPin}
                    >
                        <InputOTPGroup>
                            <InputOTPSlot index={0} />
                            <InputOTPSlot index={1} />
                            <InputOTPSlot index={2} />
                            <InputOTPSlot index={3} />
                            <InputOTPSlot index={4} />
                            <InputOTPSlot index={5} />
                        </InputOTPGroup>
                    </InputOTP>
                </Field>

                {error && <p className="text-sm text-red-500">{error}</p>}

                <Button type="submit" className="w-full max-w-[220px]">
                    Iniciar sesión
                </Button>
            </form>
        </div>
    )
}

export default Login;
