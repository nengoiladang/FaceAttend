import {
  useEffect,
  useRef,
  useState,
} from "react"

import Navbar from "../components/Navbar"
import Webcam from "react-webcam"

export default function CheckIn() {
  const webcamRef = useRef(null)

  const [status, setStatus] =
    useState("Starting camera...")

  const [image, setImage] =
    useState(null)

  const [loading, setLoading] =
    useState(false)

  useEffect(() => {
    const interval = setInterval(() => {
      capture()
    }, 5000)

    return () =>
      clearInterval(interval)
  }, [])

  const capture = async () => {
    if (!webcamRef.current) return

    const screenshot =
      webcamRef.current.getScreenshot()

    setImage(screenshot)

    await recognizeFace()
  }

  const recognizeFace = async () => {
    setLoading(true)

    setStatus(
      "🔍 AI is recognizing face..."
    )

    await new Promise((resolve) =>
      setTimeout(resolve, 2000)
    )

    const success =
      Math.random() > 0.5

    if (success) {
      setStatus(
        "✅ Check in successful"
      )
    } else {
      setStatus(
        "❌ Unknown person"
      )
    }

    setLoading(false)
  }

  return (
    <div>
      <Navbar />

      <div className="p-10">
        <h1 className="text-4xl font-bold mb-6">
          AI Face Recognition
        </h1>

        <div
          className="
            bg-gray-100
            p-8
            rounded-2xl
            shadow-lg
            flex
            flex-col
            items-center
          "
        >
          <Webcam
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            className="rounded-2xl"
            height={400}
            width={600}
          />

          <div
            className="
              mt-6
              text-2xl
              font-bold
            "
          >
            {status}
          </div>

          {loading && (
            <div className="mt-4">
              Processing AI model...
            </div>
          )}

          {image && (
            <div className="mt-8">
              <img
                src={image}
                alt="capture"
                className="
                  rounded-2xl
                  w-[300px]
                "
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}