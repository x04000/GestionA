import { useState } from "react"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { Button } from "../ui/button"
import {
    Card,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from "../ui/card"
import { Field } from "../ui/field"
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from "../ui/input-otp"
import { createPinCredential } from "./libs/idb"

const Register = ({ onSuccess }) => {
    const [pin, setPin] = useState("")
    const [error, setError] = useState("")
    const [saved, setSaved] = useState(false)

    const handleSubmit = async (event) => {
        event.preventDefault()

        if (pin.length !== 6 || !/^\d{6}$/.test(pin)) {
            setError("Introduce un PIN de 6 dígitos.")
            return
        }

        try {
            await createPinCredential(pin)
            setSaved(true)
            setError("")
            if (onSuccess) onSuccess()
        } catch (err) {
            console.error(err)
            setError('No se pudo guardar el PIN.')
        }
    }

    return (
        <div className="center">
            <Card className="w-full max-w-sm">
                <CardHeader>
                    <center><CardTitle>Crea un PIN para GestionA</CardTitle></center>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit}>
                        <div className="flex flex-col gap-6">
                            <center><Field className="w-fit">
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
                            </center>

                            {error && <p className="text-sm text-red-500">{error}</p>}
                            {saved && <p className="text-sm text-green-600">PIN guardado correctamente.</p>}
                        </div>
                    </form>
                </CardContent>
                <CardFooter className="flex-col gap-2">
                    <Button type="button" className="w-full" onClick={handleSubmit}>
                        Crear PIN
                    </Button>
                </CardFooter>
            </Card>
        </div>
    )
}

export default Register;
