import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

const SEED_PASSWORD = "Password123!";

async function hashed(): Promise<string> {
  return bcrypt.hash(SEED_PASSWORD, 10);
}

async function main(): Promise<void> {
  console.log("Seeding RideFlow database...");

  const passwordHash = await hashed();

  // ---------------------------------------------------------------------
  // Users: 1 admin, 2 riders, 3 drivers
  // ---------------------------------------------------------------------

  const admin = await prisma.user.create({
    data: {
      name: "Ava Administrator",
      email: "admin@rideflow.dev",
      phone: "+919990000001",
      passwordHash,
      role: "ADMIN",
    },
  });

  const rider1 = await prisma.user.create({
    data: {
      name: "Riya Sharma",
      email: "rider1@rideflow.dev",
      phone: "+919990000002",
      passwordHash,
      role: "RIDER",
    },
  });

  const rider2 = await prisma.user.create({
    data: {
      name: "Rohan Verma",
      email: "rider2@rideflow.dev",
      phone: "+919990000003",
      passwordHash,
      role: "RIDER",
    },
  });

  const driverUser1 = await prisma.user.create({
    data: {
      name: "Deepak Singh",
      email: "driver1@rideflow.dev",
      phone: "+919990000004",
      passwordHash,
      role: "DRIVER",
    },
  });

  const driverUser2 = await prisma.user.create({
    data: {
      name: "Manoj Kumar",
      email: "driver2@rideflow.dev",
      phone: "+919990000005",
      passwordHash,
      role: "DRIVER",
    },
  });

  const driverUser3 = await prisma.user.create({
    data: {
      name: "Suresh Yadav",
      email: "driver3@rideflow.dev",
      phone: "+919990000006",
      passwordHash,
      role: "DRIVER",
    },
  });

  // ---------------------------------------------------------------------
  // Driver profiles
  // ---------------------------------------------------------------------

  const driver1 = await prisma.driver.create({
    data: {
      userId: driverUser1.id,
      licenseNumber: "DL-0420110149646",
      isOnline: true,
      isVerified: true,
      currentLatitude: 30.7333,
      currentLongitude: 76.7794,
    },
  });

  const driver2 = await prisma.driver.create({
    data: {
      userId: driverUser2.id,
      licenseNumber: "DL-0420110149647",
      isOnline: false,
      isVerified: true,
    },
  });

  const driver3 = await prisma.driver.create({
    data: {
      userId: driverUser3.id,
      licenseNumber: "DL-0420110149648",
      isOnline: false,
      isVerified: false,
    },
  });

  // ---------------------------------------------------------------------
  // Vehicles
  // ---------------------------------------------------------------------

  await prisma.vehicle.createMany({
    data: [
      {
        driverId: driver1.id,
        vehicleType: "CAR",
        brand: "Maruti Suzuki",
        model: "Swift Dzire",
        plateNumber: "CH01AB1234",
        color: "White",
      },
      {
        driverId: driver2.id,
        vehicleType: "BIKE",
        brand: "Bajaj",
        model: "Pulsar",
        plateNumber: "CH01CD5678",
        color: "Black",
      },
      {
        driverId: driver3.id,
        vehicleType: "AUTO",
        brand: "Bajaj",
        model: "RE Auto",
        plateNumber: "CH01EF9012",
        color: "Yellow",
      },
    ],
  });

  // ---------------------------------------------------------------------
  // Driver documents
  // ---------------------------------------------------------------------

  await prisma.driverDocument.createMany({
    data: [
      {
        driverId: driver1.id,
        documentType: "DRIVING_LICENSE",
        documentUrl: "https://example.com/documents/driver1-license.pdf",
        verificationStatus: "APPROVED",
      },
      {
        driverId: driver1.id,
        documentType: "VEHICLE_RC",
        documentUrl: "https://example.com/documents/driver1-rc.pdf",
        verificationStatus: "APPROVED",
      },
      {
        driverId: driver2.id,
        documentType: "DRIVING_LICENSE",
        documentUrl: "https://example.com/documents/driver2-license.pdf",
        verificationStatus: "APPROVED",
      },
      {
        driverId: driver3.id,
        documentType: "DRIVING_LICENSE",
        documentUrl: "https://example.com/documents/driver3-license.pdf",
        verificationStatus: "PENDING",
      },
    ],
  });

  // ---------------------------------------------------------------------
  // Rides: one completed (with payment + rating), one requested, one cancelled
  // ---------------------------------------------------------------------

  const now = new Date();
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60 * 1000);

  const completedRide = await prisma.ride.create({
    data: {
      riderId: rider1.id,
      driverId: driver1.id,
      pickupAddress: "Chandigarh University",
      destinationAddress: "Sector 17, Chandigarh",
      pickupLatitude: 30.7694,
      pickupLongitude: 76.5768,
      destinationLatitude: 30.7409,
      destinationLongitude: 76.7821,
      estimatedDistance: 12.5,
      estimatedDuration: 28,
      estimatedFare: 280,
      finalFare: 280,
      status: "COMPLETED",
      paymentStatus: "SUCCESS",
      requestedAt: minutesAgo(60),
      acceptedAt: minutesAgo(55),
      startedAt: minutesAgo(45),
      completedAt: minutesAgo(20),
    },
  });

  await prisma.rideStatusHistory.createMany({
    data: [
      { rideId: completedRide.id, status: "REQUESTED", changedBy: rider1.id, createdAt: minutesAgo(60) },
      { rideId: completedRide.id, status: "ACCEPTED", changedBy: driverUser1.id, createdAt: minutesAgo(55) },
      { rideId: completedRide.id, status: "DRIVER_ARRIVING", changedBy: driverUser1.id, createdAt: minutesAgo(50) },
      { rideId: completedRide.id, status: "DRIVER_ARRIVED", changedBy: driverUser1.id, createdAt: minutesAgo(46) },
      { rideId: completedRide.id, status: "IN_PROGRESS", changedBy: driverUser1.id, createdAt: minutesAgo(45) },
      { rideId: completedRide.id, status: "COMPLETED", changedBy: driverUser1.id, createdAt: minutesAgo(20) },
    ],
  });

  const payment = await prisma.payment.create({
    data: {
      rideId: completedRide.id,
      riderId: rider1.id,
      amount: 280,
      method: "UPI",
      status: "SUCCESS",
    },
  });

  await prisma.rating.create({
    data: {
      rideId: completedRide.id,
      riderId: rider1.id,
      driverId: driver1.id,
      rating: 5,
      comment: "Smooth ride, courteous driver.",
    },
  });

  const requestedRide = await prisma.ride.create({
    data: {
      riderId: rider2.id,
      pickupAddress: "Sector 22, Chandigarh",
      destinationAddress: "Elante Mall, Chandigarh",
      pickupLatitude: 30.7398,
      pickupLongitude: 76.7827,
      destinationLatitude: 30.7046,
      destinationLongitude: 76.8014,
      estimatedDistance: 6.2,
      estimatedDuration: 15,
      estimatedFare: 130,
      status: "REQUESTED",
      paymentStatus: "PENDING",
      requestedAt: minutesAgo(5),
    },
  });

  await prisma.rideStatusHistory.create({
    data: {
      rideId: requestedRide.id,
      status: "REQUESTED",
      changedBy: rider2.id,
      createdAt: minutesAgo(5),
    },
  });

  const cancelledRide = await prisma.ride.create({
    data: {
      riderId: rider2.id,
      pickupAddress: "PGI Chandigarh",
      destinationAddress: "Panchkula Bus Stand",
      pickupLatitude: 30.7649,
      pickupLongitude: 76.7764,
      destinationLatitude: 30.6942,
      destinationLongitude: 76.8606,
      estimatedDistance: 9.8,
      estimatedDuration: 22,
      estimatedFare: 210,
      status: "CANCELLED",
      paymentStatus: "PENDING",
      requestedAt: minutesAgo(120),
      cancelledAt: minutesAgo(118),
    },
  });

  await prisma.rideStatusHistory.createMany({
    data: [
      { rideId: cancelledRide.id, status: "REQUESTED", changedBy: rider2.id, createdAt: minutesAgo(120) },
      { rideId: cancelledRide.id, status: "CANCELLED", changedBy: rider2.id, createdAt: minutesAgo(118) },
    ],
  });

  // ---------------------------------------------------------------------
  // Support ticket + notifications
  // ---------------------------------------------------------------------

  await prisma.supportTicket.create({
    data: {
      userId: rider1.id,
      rideId: completedRide.id,
      subject: "Driver took a longer route",
      description: "The driver deviated from the shortest route during my last ride.",
      status: "OPEN",
      priority: "MEDIUM",
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: rider1.id,
        title: "Ride completed",
        message: "Your ride has been completed. Please proceed to payment.",
        type: "RIDE",
      },
      {
        userId: rider1.id,
        title: "Payment successful",
        message: `Payment of ₹${payment.amount} was successful.`,
        type: "PAYMENT",
      },
      {
        userId: driverUser1.id,
        title: "Ride completed",
        message: "You have completed the ride.",
        type: "RIDE",
      },
    ],
  });

  console.log("Seeding complete.");
  console.log("---------------------------------------------------");
  console.log("Seed login credentials (all use the same password):");
  console.log(`  Password: ${SEED_PASSWORD}`);
  console.log(`  Admin:    ${admin.email}`);
  console.log(`  Rider 1:  ${rider1.email}`);
  console.log(`  Rider 2:  ${rider2.email}`);
  console.log(`  Driver 1: ${driverUser1.email} (verified, online)`);
  console.log(`  Driver 2: ${driverUser2.email} (verified, offline)`);
  console.log(`  Driver 3: ${driverUser3.email} (unverified)`);
  console.log("---------------------------------------------------");
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
