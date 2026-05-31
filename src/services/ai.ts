import { TaskCategory } from "../types";

export interface ClassificationResult {
  category: TaskCategory;
  store_type: string;
  label: string;
}

/**
 * Call server-side API to classify task text using Gemini
 */
export async function classifyTask(text: string): Promise<ClassificationResult> {
  try {
    const response = await fetch("/api/classify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      throw new Error(`Server returned error: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      category: data.category || "other",
      store_type: data.store_type || "convenience store",
      label: data.label || "General Task",
    };
  } catch (error) {
    console.error("Failed to classify task via server:", error);
    // Robust local fallback in case of connection offline or server error
    return getLocalRulesFallback(text);
  }
}

function getLocalRulesFallback(text: string): ClassificationResult {
  const normalized = text.toLowerCase();
  if (
    normalized.includes("battery") ||
    normalized.includes("screw") ||
    normalized.includes("hardware") ||
    normalized.includes("tool") ||
    normalized.includes("strip")
  ) {
    return {
      category: "hardware",
      store_type: "hardware store",
      label: "Hardware Pickup",
    };
  }
  if (
    normalized.includes("caffeine") ||
    normalized.includes("pill") ||
    normalized.includes("pharmacy") ||
    normalized.includes("med") ||
    normalized.includes("cvs") ||
    normalized.includes("prescription")
  ) {
    return {
      category: "pharmacy",
      store_type: "pharmacy",
      label: "Pharmacy Care",
    };
  }
  if (
    normalized.includes("gym") ||
    normalized.includes("workout") ||
    normalized.includes("fitness") ||
    normalized.includes("protein") ||
    normalized.includes("run")
  ) {
    return {
      category: "fitness",
      store_type: "gym",
      label: "Fitness Session",
    };
  }
  if (
    normalized.includes("apple") ||
    normalized.includes("grocery") ||
    normalized.includes("milk") ||
    normalized.includes("food") ||
    normalized.includes("market") ||
    normalized.includes("prep")
  ) {
    return {
      category: "groceries",
      store_type: "supermarket",
      label: "Grocery Supplies",
    };
  }
  if (
    normalized.includes("phone") ||
    normalized.includes("charger") ||
    normalized.includes("cable") ||
    normalized.includes("electronics") ||
    normalized.includes("computer")
  ) {
    return {
      category: "electronics",
      store_type: "electronics store",
      label: "Electronics Hub",
    };
  }
  if (
    normalized.includes("matcha") ||
    normalized.includes("coffee") ||
    normalized.includes("snack") ||
    normalized.includes("cafe") ||
    normalized.includes("eat")
  ) {
    return {
      category: "food",
      store_type: "cafe",
      label: "Cafe Treat",
    };
  }
  return {
    category: "other",
    store_type: "convenience store",
    label: "General Stop",
  };
}
