import PublicLayout from "@/src/layouts/public/PublicLayout"
import React from "react"

const AppPublicLayout = ({children} : {children: React.ReactNode}) => {
    return <PublicLayout>{children}</PublicLayout>
}

export default AppPublicLayout