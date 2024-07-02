import express from "express";
import cors from "cors";
import TelegramBot from "node-telegram-bot-api";
import "dotenv/config";
import { db, storage } from "./firebase";
import fs from "fs";
import { ref, uploadBytes } from "firebase/storage";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
const { BOT_TOKEN, PORT_OPTIONAL } = process.env;
const PORT = PORT_OPTIONAL || 8080;
const bot = new TelegramBot(BOT_TOKEN as string, { polling: true });
const app = express();
app.use(cors());
app.get("/", (req: express.Request, res: express.Response) => {
  res.send("Hello from server");
});
const commands = ["/display", "/display_single", "/add", "/invoice"];
bot.setMyCommands([
  { command: "/display", description: "Display all products" },
  {
    command: "/display_single",
    description: "Display a single product by name",
  },
  { command: "/add", description: "Add a product" },
  { command: "/update", description: "Update a product" },
  {
    command: "/invoice",
    description: "Generate a static invoice for a product",
  },
]);
let productDetails: any = {
  name: "",
  description: "",
  price: "",
  image: "",
  category: "",
};
let stage = "";
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;
  switch (text) {
    case "/start":
      start(chatId);
      break;
    case "/display":
      display(chatId);
      break;
    case "/display_single":
      displaySingle(chatId, text);
      break;
    case "/cancel":
      cancel(chatId);
      break;
    case "/invoice":
      bot.sendInvoice(
        chatId,
        "Sample Product",
        "Product description",
        "payload",
        "284685063:TEST:MTZlZmYwM2Q2MmEz",
        "USD",
        [
          {
            label: "Product",
            amount: 1000,
          },
        ]
      );
      bot.on("pre_checkout_query", (msg) => {
        console.log("Inside checkout query", msg);
        bot.answerPreCheckoutQuery(msg.id, true);
      });
      bot.on("successful_payment", (msg) => {
        const chatId = msg.chat.id;
        bot.sendMessage(chatId, "Thank you for your payment.");
      });
      break;
    case "/add":
      if (stage === "") {
        bot.sendMessage(chatId, "Please upload the product image.");
        stage = "image";
      }
      break;
    default:
      if (stage === "name") {
        productDetails.name = text;
        bot.sendMessage(chatId, "Please enter the product description.");
        stage = "description";
      } else if (stage === "description") {
        productDetails.description = text;
        bot.sendMessage(chatId, "Please enter the product price.");
        stage = "price";
      } else if (stage === "price") {
        productDetails.price = text;
        bot.sendMessage(
          chatId,
          "Please enter the product category.\n1. Dresses\n2. Tops\n3. Skirts\n4. Accessories\n5. Jackets & Coats\n6. Pants & Shorts\n7. Bags"
        );
        stage = "category";
      } else if (stage === "category") {
        productDetails.category = text;
        try {
          const docRef = await addDoc(collection(db, "products"), {
            name: productDetails.name,
            description: productDetails.description,
            price: productDetails.price,
            image: productDetails.image,
            category: productDetails.category,
          });
          console.log("Document written with ID: ", docRef.id);
        } catch (error) {
          console.error("Error adding document: ", error);
        }
        bot.sendMessage(chatId, "Product added successfully ✅");
        console.log(productDetails);
        stage = "";
      }
      break;
  }
  if (text === "/update") {
    stage = "update";
    bot.sendMessage(
      chatId,
      "Please enter the name of the product you want to update."
    );
  } else if (stage === "update") {
    productDetails.name = text;
    const querySnapshot = await getDocs(collection(db, "products"));
    let productFound = false;
    querySnapshot.forEach((doc) => {
      if (doc.data().name === productDetails.name) {
        productFound = true;
      }
    });
    if (productFound) {
      bot.sendMessage(
        chatId,
        "What field do you want to update? (name, description, price, image)"
      );
      stage = "update_field";
    } else {
      bot.sendMessage(
        chatId,
        `No product found with the name: ${productDetails.name}`
      );
      stage = "";
    }
  } else if (stage === "update_field") {
    productDetails.field = text;
    bot.sendMessage(
      chatId,
      `Please enter the new value for the ${productDetails.field}.`
    );
    stage = "update_value";
  } else if (stage === "update_value") {
    productDetails.value = text;
    const productRef = doc(db, "products", productDetails.name);
    const updatedField: { [key: string]: any } = {};
    updatedField[productDetails.field] = productDetails.value;
    await updateDoc(productRef, updatedField);
    bot.sendMessage(
      chatId,
      `Product ${productDetails.name} updated successfully ✅`
    );
    stage = "";
  }
  // console.log(msg);
});

// bot.on("successful_payment", (msg) => {
//   console.log("Inside successful payment", msg);
//   const chatId = msg.chat.id;
//   bot.sendMessage(chatId, "Thank you for your purchase!");
// });

bot.on("photo", async (msg) => {
  if (stage === "image") {
    if (!msg.photo) return;
    const photo = msg.photo[msg.photo.length - 1];
    const file = await bot.downloadFile(photo.file_id, "./");
    console.log(file);
    const metadata = {
      contentType: "image/jpeg",
    };
    const storageRef = ref(storage, file);
    const data = fs.readFileSync(file);
    const imageUpload = await uploadBytes(storageRef, data, metadata);
    console.log("Image Upload Firebase", imageUpload);
    fs.unlinkSync(file);
    productDetails.image = `https://firebasestorage.googleapis.com/v0/b/telegram-bot-d6f8c.appspot.com/o/${file}?alt=media&token=369308ff-bfa1-4619-a407-55b7a34eb4cb`;
    bot.sendMessage(msg.chat.id, "Please enter the product name.");
    stage = "name";
  }
});
function start(chatId: number) {
  const commandsList = commands.join("\n");
  bot.sendMessage(
    chatId,
    `Welcome! Here are your commands:\n\n${commandsList}`
  );
}
async function display(chatId: number) {
  const querySnapshot = await getDocs(collection(db, "products"));
  querySnapshot.forEach((doc) => {
    let productDetail = `Name: ${doc.data().name}\nDescription: ${
      doc.data().description
    }\nPrice: ${doc.data().price}\nCategory: ${doc.data().category}`;
    if (doc.data().image) {
      bot.sendPhoto(chatId, doc.data().image, { caption: productDetail });
    } else {
      bot.sendMessage(chatId, productDetail);
    }
  });
}
async function displaySingle(chatId: number, text: string) {
  if (stage !== "display_single") {
    bot.sendMessage(chatId, "Please enter the product name.");
    stage = "display_single";
  } else {
    const productName = text;
    const querySnapshot = await getDocs(collection(db, "products"));
    let productFound = false;
    querySnapshot.forEach((doc) => {
      if (doc.data().name === productName) {
        productFound = true;
        let productDetail = `Name: ${doc.data().name}\nDescription: ${
          doc.data().description
        }\nPrice: ${doc.data().price}`;
        bot.sendPhoto(chatId, doc.data().image, { caption: productDetail });
      }
    });
    if (!productFound) {
      bot.sendMessage(chatId, `No product found with the name: ${productName}`);
    }
    stage = "";
  }
}
function cancel(chatId: number) {
  stage = "";
  bot.sendMessage(chatId, "Operation cancelled.");
}
function sendInvoice(chatId: number) {
  const invoiceDetails = {
    title: "Invoice Title",
    description: "Invoice Description",
    payload: "Invoice Payload",
    start_parameter: "Start Parameter",
    currency: "USD",
    prices: [
      { label: "Dresses", amount: 1000 },
      { label: "Accessories", amount: 2000 },
      { label: "Watches", amount: 3000 },
    ],
  };
  bot.sendMessage(
    chatId,
    `Invoice Details:\n\nTitle: ${invoiceDetails.title}\nDescription: ${
      invoiceDetails.description
    }\nCurrency: ${invoiceDetails.currency}\n\nItems:\n${invoiceDetails.prices
      .map(
        (item) =>
          `${item.label}: ${item.amount / 100} ${invoiceDetails.currency}`
      )
      .join("\n")}`
  );
}
async function add(chatId: number, text: string) {
  if (text === "/add") {
    bot.sendMessage(chatId, "Please upload the product image.");
    stage = "image";
  } else if (stage === "name") {
    productDetails.name = text;
    bot.sendMessage(chatId, "Please enter the product description.");
    stage = "description";
  } else if (stage === "description") {
    productDetails.description = text;
    bot.sendMessage(chatId, "Please enter the product price.");
    stage = "price";
  } else if (stage === "price") {
    productDetails.price = text;
    bot.sendMessage(
      chatId,
      "Please enter the product category.\n1. Dresses\n2. Tops\n3. Skirts\n4. Accessories\n5. Jackets & Coats\n6. Pants & Shorts\n7. Bags"
    );
    stage = "category";
  } else if (stage === "category") {
    productDetails.category = text;
    try {
      const docRef = await addDoc(collection(db, "products"), {
        name: productDetails.name,
        description: productDetails.description,
        price: productDetails.price,
        image: productDetails.image,
        category: productDetails.category,
      });
      console.log("Document written with ID: ", docRef.id);
    } catch (error) {
      console.error("Error adding document: ", error);
    }
    bot.sendMessage(chatId, "Product added successfully ✅");
    console.log(productDetails);
    stage = "";
  }
}
app.listen(PORT, () => {
  console.log(`Server started on PORT ${PORT}!`);
});
