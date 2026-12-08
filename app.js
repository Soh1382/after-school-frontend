const app = Vue.createApp({
  data() {
    return {
      siteName: "AfterSchool Academy",
      sortBy: "topic",
      sortOrder: "ascending",
      cart: [],
      showCart: false,
      customerName: "",
      customerPhone: "",
      orderMessage: "",
      lessons: [
        {
          _id: "1",
          topic: "Maths",
          location: "Hendon",
          price: 40,
          space: 5,
          icon: "fa-solid fa-calculator",
        },
        {
          _id: "2",
          topic: "English",
          location: "Colindale",
          price: 35,
          space: 5,
          icon: "fa-solid fa-book-open",
        },
        {
          _id: "3",
          topic: "Science",
          location: "Finchley",
          price: 50,
          space: 5,
          icon: "fa-solid fa-flask",
        },
        {
          _id: "4",
          topic: "Coding",
          location: "Brent Cross",
          price: 60,
          space: 5,
          icon: "fa-solid fa-code",
        },
        {
          _id: "5",
          topic: "Football",
          location: "Hendon",
          price: 45,
          space: 5,
          icon: "fa-solid fa-futbol",
        },
        {
          _id: "6",
          topic: "Basketball",
          location: "Wembley",
          price: 40,
          space: 5,
          icon: "fa-solid fa-basketball",
        },
        {
          _id: "7",
          topic: "Art",
          location: "Camden",
          price: 30,
          space: 5,
          icon: "fa-solid fa-palette",
        },
        {
          _id: "8",
          topic: "Music",
          location: "Edgware",
          price: 55,
          space: 5,
          icon: "fa-solid fa-music",
        },
        {
          _id: "9",
          topic: "Geography",
          location: "Barnet",
          price: 35,
          space: 5,
          icon: "fa-solid fa-earth-europe",
        },
        {
          _id: "10",
          topic: "Drama",
          location: "Golders Green",
          price: 45,
          space: 5,
          icon: "fa-solid fa-masks-theater",
        },
      ],
    };
  },

  computed: {
    sortedLessons() {
      return [...this.lessons].sort((a, b) => {
        let comparison;

        if (typeof a[this.sortBy] === "string") {
          comparison = a[this.sortBy].localeCompare(b[this.sortBy]);
        } else {
          comparison = a[this.sortBy] - b[this.sortBy];
        }

        if (this.sortOrder === "ascending") {
          return comparison;
        } else {
          return -comparison;
        }
      });
    },

    cartCount() {
      return this.cart.reduce((total, item) => total + item.quantity, 0);
    },

    cartTotal() {
      return this.cart.reduce(
        (total, item) => total + item.lesson.price * item.quantity,
        0,
      );
    },

    isNameValid() {
      return /^[A-Za-z]+$/.test(this.customerName);
    },

    isPhoneValid() {
      return /^[0-9]+$/.test(this.customerPhone);
    },

    canCheckout() {
      return this.isNameValid && this.isPhoneValid && this.cartCount > 0;
    },
  },

  methods: {
    addToCart(lesson) {
      if (lesson.space > 0) {
        this.orderMessage = "";
        const existingItem = this.cart.find(
          (item) => item.lesson._id === lesson._id,
        );

        if (existingItem) {
          existingItem.quantity++;
        } else {
          this.cart.push({
            lesson: lesson,
            quantity: 1,
          });
        }

        lesson.space--;
      }
    },

    toggleCart() {
      if (this.cartCount > 0) {
        this.showCart = !this.showCart;
      }
    },

    removeFromCart(item) {
      const index = this.cart.findIndex(
        (entry) => entry.lesson._id === item.lesson._id,
      );

      if (index === -1) {
        return;
      }

      item.lesson.space++;
      item.quantity--;

      if (item.quantity === 0) {
        this.cart.splice(index, 1);
      }

      if (this.cart.length === 0) {
        this.showCart = false;
      }
    },

    buildOrder() {
      return {
        name: this.customerName,
        phone: this.customerPhone,

        lessonIDs: this.cart.flatMap((item) =>
          Array(item.quantity).fill(item.lesson._id),
        ),

        spaces: this.cartCount,
      };
    },

    checkout() {
      if (!this.canCheckout) {
        return;
      }

      const order = this.buildOrder();

      this.orderMessage =
        "Thank you, " +
        order.name +
        "! Your order for " +
        order.spaces +
        " space(s) was successful.";

      this.cart = [];
      this.customerName = "";
      this.customerPhone = "";
      this.showCart = false;
    },
  },
});

app.mount("#app");
